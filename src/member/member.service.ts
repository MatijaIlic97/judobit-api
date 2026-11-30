import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { Member } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';
import { CreateMemberDto } from './dto/create-member.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import { FilterMembersDto } from './dto/filter-members.dto.js';

@Injectable()
export class MemberService {
  constructor(private readonly prisma: PrismaService) {}

  async members(filters: FilterMembersDto) {
    const year = filters.year ?? new Date().getFullYear();

    const members = await this.prisma.member.findMany({
      where: {
        ...(filters.belt && { belt: filters.belt }),
        ...(filters.location && { location: filters.location }),
        ...(filters.group && { group: filters.group }),
        ...(filters.gender && { gender: filters.gender }),
      },
      include: { seasonPoints: { where: { year } } },
    });

    // Flatten the (at most one) season row into a `points` field for the year.
    return members.map(({ seasonPoints, ...member }) => ({
      ...member,
      points: seasonPoints[0]?.points ?? 0,
    }));
  }

  // Members ranked by their points for the season (defaults to current year).
  // ✅ members and parents can see this, so it returns only what a ranking
  //    needs — never phone numbers, dates of birth, weight, medical or payment
  //    dates, or account links. Staff get the full records from GET /members.
  async leaderboard(filters: FilterMembersDto) {
    const members = await this.members(filters);
    return members
      .sort((a, b) => b.points - a.points)
      .map((member) => ({
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        picture: member.picture,
        belt: member.belt,
        group: member.group,
        gender: member.gender,
        location: member.location,
        points: member.points,
      }));
  }

  // Members whose parent is the requesting user.
  async myChildren(parentId: number): Promise<Member[]> {
    return this.prisma.member.findMany({
      where: { parentId },
    });
  }

  // The member record linked to the requesting user's account.
  async me(userId: number): Promise<Member> {
    const member = await this.prisma.member.findUnique({
      where: { userId },
    });
    if (!member)
      throw new NotFoundException('No member profile is linked to your account');
    return member;
  }

  async createMember(createMemberDto: CreateMemberDto): Promise<Member> {
    return await this.prisma.member.create({
      data: {
        ...this.toMemberData(createMemberDto),
        // set once at creation (payments made before the app); afterwards
        // only payments change it
        lastPayment: new Date(createMemberDto.lastPayment),
      },
    });
  }

  async update(id: number, updateMemberDto: UpdateMemberDto) {
    const memberfound = await this.prisma.member.findUnique({ where: { id } });
    if (!memberfound) throw new NotFoundException(`Member #${id} not found`);

    return this.prisma.member.update({
      where: { id },
      data: this.toMemberData(updateMemberDto),
    });
  }

  // ✅ DTO → Prisma data with every field listed explicitly. Never spread the
  //    DTO into Prisma: relation keys (account, parent, userId, parentId…)
  //    would let a caller link accounts or create/edit users via nested writes.
  private toMemberData(dto: UpdateMemberDto) {
    return {
      firstName: dto.firstName,
      lastName: dto.lastName,
      dob: new Date(dto.dob),
      startDate: new Date(dto.startDate),
      belt: dto.belt,
      lastPromotion: new Date(dto.lastPromotion),
      phoneNumber: dto.phoneNumber,
      location: dto.location,
      parentName: dto.parentName,
      parentPhoneNumber: dto.parentPhoneNumber,
      picture: dto.picture,
      lastMedicalCheck: new Date(dto.lastMedicalCheck),
      lastRegistrationDate: new Date(dto.lastRegistrationDate),
      weight: Number(dto.weight),
      group: dto.group,
      gender: dto.gender,
    };
  }

  async remove(id: number) {
    const member = await this.prisma.member.findUnique({ where: { id } });
    if (!member) throw new NotFoundException(`Member #${id} not found`);

    return this.prisma.member.delete({
      where: { id },
    });
  }

  async getStats(id: number, requester: { id: number; role: Role }) {
    const now = new Date();
    const year = now.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const startOfNextYear = new Date(year + 1, 0, 1);
    const startOfMonth = new Date(year, now.getMonth(), 1);

    const member = await this.prisma.member.findUnique({
      where: { id },
      include: {
        trainings: true,
        seasonPoints: { where: { year } },
        competitionEntries: {
          where: {
            competition: { date: { gte: startOfYear, lt: startOfNextYear } },
          },
        },
      },
    });
    if (!member) throw new NotFoundException(`Member #${id} not found`);

    // Members and parents may only view stats for their own profile or their
    // children; trainers, head trainers and admins can view anyone's.
    const staffRoles: Role[] = [Role.TRAINER, Role.HEAD_TRAINER, Role.ADMIN];
    if (!staffRoles.includes(requester.role)) {
      const isOwnProfile = member.userId === requester.id;
      const isOwnChild = member.parentId === requester.id;
      if (!isOwnProfile && !isOwnChild) {
        throw new ForbiddenException(
          "You can only view your own or your children's stats",
        );
      }
    }

    // Points for the current season (the single (member, year) row, if any).
    const seasonPoints = member.seasonPoints[0]?.points ?? 0;

    // Trainings attended this season / this month.
    const trainingsThisYear = member.trainings.filter(
      (t) => new Date(t.date) >= startOfYear,
    ).length;
    const trainingsThisMonth = member.trainings.filter(
      (t) => new Date(t.date) >= startOfMonth,
    ).length;

    // Points earned specifically at competitions held this season.
    const competitionPoints = member.competitionEntries.reduce(
      (sum, entry) => sum + entry.points,
      0,
    );

    // Leaderboard place this season: 1 + the number of members with strictly
    // more season points than this member.
    const higherCount = await this.prisma.memberSeasonPoints.count({
      where: { year, points: { gt: seasonPoints } },
    });
    const leaderboardPlace = higherCount + 1;

    const { seasonPoints: _seasonPoints, ...memberData } = member;

    return {
      ...memberData,
      seasonPoints,
      trainingsThisYear,
      competitionPoints,
      trainingsThisMonth,
      leaderboardPlace,
    };
  }
}
