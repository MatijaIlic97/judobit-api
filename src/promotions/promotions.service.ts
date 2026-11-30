// promotions/promotions.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import {
  CreatePromotionDto,
  PromotionEntryDto,
} from './dto/create-promotions.dto.js';
import { UpdatePromotionDto } from './dto/update-promotion.dto.js';

const withMembers = { entries: { include: { member: true } } } as const;

// A promotion is a preliminary list of candidates until promote() is called.
// Only then do the members' belts change.
@Injectable()
export class PromotionsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.promotion.findMany({
      include: withMembers,
      orderBy: { date: 'desc' },
    });
  }

  // ✅ creating a promotion no longer touches anyone's belt
  async create(createPromotionDto: CreatePromotionDto) {
    const { date, location, entries = [] } = createPromotionDto;

    return this.prisma.promotion.create({
      data: {
        date: date ? new Date(date) : new Date(),
        location,
        entries: { create: await this.buildEntries(entries) },
      },
      include: withMembers,
    });
  }

  async update(id: number, updatePromotionDto: UpdatePromotionDto) {
    await this.findPending(id);
    const { date, location, entries } = updatePromotionDto;
    const newEntries = entries ? await this.buildEntries(entries) : undefined;

    return this.prisma.promotion.update({
      where: { id },
      data: {
        ...(date && { date: new Date(date) }),
        ...(location && { location }),
        // `entries`, when sent, replaces the whole candidate list
        ...(newEntries && {
          entries: { deleteMany: {}, create: newEntries },
        }),
      },
      include: withMembers,
    });
  }

  // ✅ apply the promotion: every candidate gets their new belt and the
  // promotion date — all of them or none
  async promote(id: number) {
    return this.prisma.$transaction(
      async (tx) => {
        // Claim the promotion before touching any member. The
        // `promotedAt: null` condition makes this atomic, so a double-click or
        // two trainers promoting at once can't apply it twice.
        const claimed = await tx.promotion.updateMany({
          where: { id, promotedAt: null },
          data: { promotedAt: new Date() },
        });
        if (claimed.count === 0) {
          const exists = await tx.promotion.findUnique({
            where: { id },
            select: { id: true },
          });
          if (!exists)
            throw new NotFoundException(`Promotion #${id} not found`);
          throw new ConflictException(
            `Promotion #${id} has already been applied`,
          );
        }

        const promotion = await tx.promotion.findUniqueOrThrow({
          where: { id },
          include: {
            entries: { include: { member: { select: { belt: true } } } },
          },
        });
        // Throwing here rolls back the claim above as well.
        if (promotion.entries.length === 0) {
          throw new BadRequestException(
            'Add at least one member before promoting',
          );
        }

        for (const entry of promotion.entries) {
          // fromBelt was only provisional while the list was pending — record
          // the belt the member actually had at the moment of promotion
          await tx.promotionEntry.update({
            where: { id: entry.id },
            data: { fromBelt: entry.member.belt },
          });
          await tx.member.update({
            where: { id: entry.memberId },
            data: { belt: entry.toBelt, lastPromotion: promotion.date },
          });
        }

        return tx.promotion.findUniqueOrThrow({
          where: { id },
          include: withMembers,
        });
      },
      // One update per member; leave headroom over the 5s default for large lists.
      { timeout: 15_000 },
    );
  }

  async remove(id: number) {
    const promotion = await this.prisma.promotion.findUnique({
      where: { id },
      include: { entries: true },
    });
    if (!promotion) throw new NotFoundException(`Promotion #${id} not found`);

    // A pending promotion never changed anyone's belt, so there's nothing to
    // revert — only an applied one needs undoing.
    if (promotion.promotedAt) {
      // ✅ revert each member's belt and lastPromotion
      await this.prisma.$transaction(
        promotion.entries.map((entry) =>
          this.prisma.member.update({
            where: { id: entry.memberId },
            data: {
              belt: entry.fromBelt, // ✅ revert to previous belt
              lastPromotion: promotion.date, // revert date
            },
          }),
        ),
      );
    }

    return this.prisma.promotion.delete({ where: { id } });
  }

  private async findPending(id: number) {
    const promotion = await this.prisma.promotion.findUnique({ where: { id } });
    if (!promotion) throw new NotFoundException(`Promotion #${id} not found`);
    if (promotion.promotedAt) {
      throw new ConflictException(`Promotion #${id} has already been applied`);
    }
    return promotion;
  }

  /**
   * {memberId, toBelt} pairs → PromotionEntry rows. fromBelt is the member's
   * belt right now; promote() refreshes it, since belts can change while a
   * promotion sits pending.
   */
  private async buildEntries(entries: PromotionEntryDto[]) {
    // the same member twice would mean two belt changes — keep the last one
    const unique = [
      ...new Map(entries.map((entry) => [entry.memberId, entry])).values(),
    ];
    if (unique.length === 0) return [];

    const members = await this.prisma.member.findMany({
      where: { id: { in: unique.map((entry) => entry.memberId) } },
      select: { id: true, belt: true },
    });

    return unique.map((entry) => {
      const member = members.find((m) => m.id === entry.memberId);
      if (!member) {
        throw new BadRequestException(`Member #${entry.memberId} not found`);
      }
      return {
        memberId: entry.memberId,
        fromBelt: member.belt,
        toBelt: entry.toBelt,
      };
    });
  }
}
