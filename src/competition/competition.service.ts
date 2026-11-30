// competition/competition.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { PointsService } from '../points/points.service.js';
import { CreateCompetitionDto } from './dto/create-competition.dto.js';

// Leaderboard scoring: every participant earns points just for taking part,
// and each won match adds a win bonus on top.
const POINTS_PER_PARTICIPATION = 1;
const POINTS_PER_WIN = 1;

@Injectable()
export class CompetitionService {
  constructor(
    private prisma: PrismaService,
    private points: PointsService,
  ) {}

  findAll() {
    return this.prisma.competition.findMany({
      include: {
        participants: { include: { member: true } },
        matches: { include: { member: true } },
      },
      orderBy: { date: 'desc' },
    });
  }

  findOne(id: number) {
    return this.prisma.competition.findUnique({
      where: { id },
      include: {
        participants: { include: { member: true } },
        matches: { include: { member: true } },
      },
    });
  }

  async create(createCompetitionDto: CreateCompetitionDto) {
    const { name, date, location, participants, matches = [] } =
      createCompetitionDto;

    const competitionDate = date ? new Date(date) : new Date();
    const pointsByMember = this.pointsByMember(participants, matches);

    const competition = await this.prisma.competition.create({
      data: {
        name,
        date: competitionDate,
        location,
        participants: {
          create: participants.map((p) => ({
            member: { connect: { id: p.memberId } },
            category: p.category,
            points: pointsByMember.get(p.memberId) ?? 0,
          })),
        },
        matches: {
          create: matches.map((m) => ({
            member: { connect: { id: m.memberId } },
            won: m.won ?? false,
            opponent: m.opponent,
          })),
        },
      },
      include: {
        participants: { include: { member: true } },
        matches: { include: { member: true } },
      },
    });

    // ✅ season points = participation points + win bonuses
    await this.points.applySeasonPoints(
      pointsByMember,
      competitionDate.getFullYear(),
    );

    return competition;
  }

  async update(id: number, updateCompetitionDto: CreateCompetitionDto) {
    const existing = await this.prisma.competition.findUnique({
      where: { id },
      include: { participants: true, matches: true },
    });
    if (!existing) throw new NotFoundException(`Competition #${id} not found`);

    const { name, date, location, participants, matches = [] } =
      updateCompetitionDto;
    const newDate = date ? new Date(date) : existing.date;
    const pointsByMember = this.pointsByMember(participants, matches);

    // ✅ revert the points previously awarded (in their original season)
    await this.points.applySeasonPoints(
      this.pointsByMember(existing.participants, existing.matches, -1),
      existing.date.getFullYear(),
    );

    // full replace of participants and matches
    const competition = await this.prisma.competition.update({
      where: { id },
      data: {
        name,
        date: newDate,
        location,
        participants: {
          deleteMany: {},
          create: participants.map((p) => ({
            member: { connect: { id: p.memberId } },
            category: p.category,
            points: pointsByMember.get(p.memberId) ?? 0,
          })),
        },
        matches: {
          deleteMany: {},
          create: matches.map((m) => ({
            member: { connect: { id: m.memberId } },
            won: m.won ?? false,
            opponent: m.opponent,
          })),
        },
      },
      include: {
        participants: { include: { member: true } },
        matches: { include: { member: true } },
      },
    });

    // ✅ apply the new points (in the possibly-updated season)
    await this.points.applySeasonPoints(pointsByMember, newDate.getFullYear());

    return competition;
  }

  async remove(id: number) {
    const competition = await this.prisma.competition.findUnique({
      where: { id },
      include: { participants: true, matches: true },
    });
    if (!competition) throw new NotFoundException(`Competition #${id} not found`);

    // ✅ revert the points that were awarded for this competition (negative deltas)
    await this.points.applySeasonPoints(
      this.pointsByMember(competition.participants, competition.matches, -1),
      competition.date.getFullYear(),
    );

    // participants and matches are removed via onDelete: Cascade
    return this.prisma.competition.delete({ where: { id } });
  }

  /**
   * Season-point delta per member: POINTS_PER_PARTICIPATION for each member who
   * took part, plus POINTS_PER_WIN for every won match. Pass sign = -1 to build
   * a reverting delta (e.g. when editing or removing a competition).
   */
  private pointsByMember(
    participants: { memberId: number }[],
    matches: { memberId: number; won?: boolean }[],
    sign = 1,
  ) {
    const pointsByMember = new Map<number, number>();
    const add = (memberId: number, points: number) =>
      pointsByMember.set(
        memberId,
        (pointsByMember.get(memberId) ?? 0) + sign * points,
      );

    for (const participant of participants) {
      add(participant.memberId, POINTS_PER_PARTICIPATION);
    }
    for (const match of matches) {
      if (match.won) add(match.memberId, POINTS_PER_WIN);
    }
    return pointsByMember;
  }
}
