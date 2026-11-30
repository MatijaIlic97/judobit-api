// points/points.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';

@Injectable()
export class PointsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Apply a map of memberId -> point delta to a given season (year), in a
   * single transaction. Deltas may be negative (e.g. when reverting a
   * competition). The (memberId, year) row is created on first award.
   */
  async applySeasonPoints(pointsByMember: Map<number, number>, year: number) {
    const entries = [...pointsByMember].filter(([, points]) => points !== 0);
    if (!entries.length) return;

    await this.prisma.$transaction(
      entries.map(([memberId, points]) =>
        this.prisma.memberSeasonPoints.upsert({
          where: { memberId_year: { memberId, year } },
          create: { memberId, year, points },
          update: { points: { increment: points } },
        }),
      ),
    );
  }

  /** Award the same number of points to several members for one season. */
  async awardEach(memberIds: number[], year: number, points = 1) {
    const pointsByMember = new Map<number, number>();
    for (const id of memberIds) {
      pointsByMember.set(id, (pointsByMember.get(id) ?? 0) + points);
    }
    await this.applySeasonPoints(pointsByMember, year);
  }
}
