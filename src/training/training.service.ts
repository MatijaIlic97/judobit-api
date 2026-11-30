import {
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTrainingDto } from './dto/create-training.dto.js';
import { UpdateTrainingDto } from './dto/update-training.dto.js';
import { PrismaService } from '../prisma.service.js';
import { PointsService } from '../points/points.service.js';
import { Role } from '../generated/prisma/enums.js';
import { randomBytes, timingSafeEqual } from 'crypto';

/** Constant-time string comparison, so response timing can't reveal the code. */
function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Person making a check-in request, as attached to request.user by the JWT guard. */
type CheckinUser = { id: number; role: Role };

/** How long after a training is created the QR check-in stays open. */
const CHECKIN_WINDOW_MINUTES = 45;

@Injectable()
export class TrainingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly points: PointsService,
  ) {}

  async create(createTrainingDto: CreateTrainingDto) {
    // ✅ explicit fields only — spreading the DTO would let a caller set e.g.
    //    `createdAt` and keep the QR check-in window open indefinitely
    const {
      memberIDs = [],
      location,
      group,
      date,
      description,
    } = createTrainingDto;
    const trainingData = { location, group, date, description };

    const training = await this.prisma.training.create({
      data: {
        ...trainingData,
        // ✅ secret for the QR link — check-in requires it, so the sequential
        //    training id alone isn't enough to check in from home
        checkinCode: randomBytes(16).toString('base64url'),
        members: {
          connect: memberIDs.map((id) => ({ id })),
        },
      },
      include: {
        members: true,
      },
    });

    // ✅ +1 point for each member who showed up, in the training's season
    if (memberIDs?.length) {
      await this.points.awardEach(
        memberIDs,
        new Date(trainingData.date).getFullYear(),
      );
    }

    return training;
  }

  /** Trainings with `from <= date < to`; either bound may be left out. */
  async findAll(from?: string, to?: string) {
    const date =
      from || to
        ? {
            ...(from && { gte: new Date(from) }),
            ...(to && { lt: new Date(to) }),
          }
        : undefined;

    return this.prisma.training.findMany({
      where: date && { date },
      include: {
        members: true,
      },
    });
  }

  /** One page of trainings, newest first. A page past the end is clamped to the last one. */
  async findPage(page = 1, pageSize = 12) {
    const total = await this.prisma.training.count();
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, totalPages);

    const trainings = await this.prisma.training.findMany({
      include: { members: true },
      // id breaks ties between trainings on the same date, so pages never overlap
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    });

    return { trainings, total, page: currentPage, pageSize, totalPages };
  }

  findOne(id: number) {
    return this.prisma.training.findUnique({
      where: { id },
      include: {
        members: true,
      },
    });
  }

  async update(id: number, updateTrainingDto: UpdateTrainingDto) {
    const training = await this.prisma.training.findUnique({
      where: { id },
      include: { members: true },
    });
    if (!training) throw new NotFoundException(`Training #${id} not found`);

    const { memberIDs, location, group, date, description } = updateTrainingDto;
    const trainingData = { location, group, date, description };

    const oldMemberIds = training.members.map((m) => m.id);
    const oldYear = new Date(training.date).getFullYear();
    const newMemberIds = memberIDs ?? oldMemberIds;
    const newYear = new Date(trainingData.date ?? training.date).getFullYear();

    const updated = await this.prisma.training.update({
      where: { id },
      data: {
        ...trainingData,
        ...(memberIDs && {
          members: {
            set: memberIDs.map((id) => ({ id })),
          },
        }),
      },
      include: {
        members: true,
      },
    });

    // Move points: revoke -1 from previous participants, award +1 to the new
    // ones. When the season (year) is unchanged we net the deltas so members
    // who stayed are untouched; otherwise we shift their point from old to new.
    if (oldYear === newYear) {
      const delta = new Map<number, number>();
      for (const memberId of oldMemberIds) {
        delta.set(memberId, (delta.get(memberId) ?? 0) - 1);
      }
      for (const memberId of newMemberIds) {
        delta.set(memberId, (delta.get(memberId) ?? 0) + 1);
      }
      await this.points.applySeasonPoints(delta, newYear);
    } else {
      await this.points.awardEach(oldMemberIds, oldYear, -1);
      await this.points.awardEach(newMemberIds, newYear, 1);
    }

    return updated;
  }

  /** Whether the 45-minute check-in window has elapsed since creation. */
  private isExpired(createdAt: Date): boolean {
    const closesAt = createdAt.getTime() + CHECKIN_WINDOW_MINUTES * 60_000;
    return Date.now() > closesAt;
  }

  /**
   * The members a caller is allowed to check in:
   *  - PARENT → their children
   *  - MEMBER → their own linked member profile
   * Anyone else has nobody to check in.
   */
  private eligibleMembers(user: CheckinUser) {
    if (user.role === Role.PARENT)
      return this.prisma.member.findMany({ where: { parentId: user.id } });
    if (user.role === Role.MEMBER)
      return this.prisma.member.findMany({ where: { userId: user.id } });
    return Promise.resolve([]);
  }

  // GET /training/:id/checkin — training info, whether the window closed, and
  // the people this caller may check in (each flagged if already attending).
  async getCheckin(trainingId: number, user: CheckinUser) {
    const training = await this.prisma.training.findUnique({
      where: { id: trainingId },
      include: { members: { select: { id: true } } },
      // ✅ members and parents call this — never hand them the QR secret
      omit: { checkinCode: true },
    });
    if (!training)
      throw new NotFoundException(`Training #${trainingId} not found`);

    const { members, ...trainingData } = training;
    const attendeeIds = new Set(members.map((m) => m.id));

    const eligible = (await this.eligibleMembers(user)).map((member) => ({
      ...member,
      alreadyCheckedIn: attendeeIds.has(member.id),
    }));

    return {
      training: trainingData,
      expired: this.isExpired(training.createdAt),
      eligible,
    };
  }

  // POST /training/:id/checkin — add the given members to attendance.
  // 403 without the training's QR code, 410 once the window closes, 403 if a
  // member isn't the caller's, and the point award only fires for members
  // newly added (so repeat calls are safe).
  async checkin(
    trainingId: number,
    memberIds: number[],
    code: string,
    user: CheckinUser,
  ) {
    const found = await this.prisma.training.findUnique({
      where: { id: trainingId },
    });
    if (!found)
      throw new NotFoundException(`Training #${trainingId} not found`);

    // ✅ the code from the QR shows the caller was at the training, not just
    //    guessing ids. Checked first, so nothing else (e.g. whether the window
    //    is still open) can be probed without it. Trainings from before codes
    //    existed have none and can't be checked into this way.
    const { checkinCode, ...training } = found;
    if (!checkinCode || !safeEqual(code, checkinCode))
      throw new ForbiddenException('Invalid check-in code');

    if (this.isExpired(training.createdAt))
      throw new GoneException('The check-in window for this training has closed');

    const eligibleIds = new Set(
      (await this.eligibleMembers(user)).map((m) => m.id),
    );
    for (const id of memberIds) {
      if (!eligibleIds.has(id))
        throw new ForbiddenException(
          `You are not allowed to check in member #${id}`,
        );
    }

    // Idempotent add: only connect (and award points to) members not already
    // on the attendance list, so scanning twice doesn't double-count.
    const already = await this.prisma.member.findMany({
      where: { id: { in: memberIds }, trainings: { some: { id: trainingId } } },
      select: { id: true },
    });
    const alreadyIds = new Set(already.map((m) => m.id));
    const added = memberIds.filter((id) => !alreadyIds.has(id));

    if (added.length) {
      await this.prisma.training.update({
        where: { id: trainingId },
        data: { members: { connect: added.map((id) => ({ id })) } },
      });
      await this.points.awardEach(added, new Date(training.date).getFullYear());
    }

    return {
      training,
      checkedIn: memberIds,
      added,
      alreadyCheckedIn: [...alreadyIds],
    };
  }

  async remove(id: number) {
    const training = await this.prisma.training.findUnique({
      where: { id },
      include: { members: true },
    });
    if (!training) throw new NotFoundException(`Training #${id} not found`);

    const deleted = await this.prisma.training.delete({
      where: { id },
    });

    // Revoke the attendance point each member earned for this training, in the
    // training's season, so their season points stay accurate.
    const memberIds = training.members.map((m) => m.id);
    if (memberIds.length) {
      await this.points.awardEach(
        memberIds,
        new Date(training.date).getFullYear(),
        -1,
      );
    }

    return deleted;
  }
}
