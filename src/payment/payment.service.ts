import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import {
  assertLocationAccess,
  locationFilter,
  LocationScopedUser,
} from '../auth/location-access.js';

// internal bookkeeping for delete(); never sent to the client
const hidden = { previousLastPayments: true } as const;

/** memberId → that member's lastPayment before a payment (ISO string). */
type PreviousLastPayments = Record<string, string>;

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  // ✅ payments move cash-register balances, so they follow the same rule as
  //    the cash register: admins see every location, everyone else their own
  //    With a month and/or year, only that month's payments (a missing half
  //    defaults to the current one); with neither, every payment.
  findAll(user: LocationScopedUser, month?: number, year?: number) {
    let dateRange: { gte: Date; lt: Date } | undefined;
    if (month !== undefined || year !== undefined) {
      const now = new Date();
      const m = month ?? now.getMonth() + 1;
      const y = year ?? now.getFullYear();
      // same month boundaries as the cash register, so both pages agree
      dateRange = { gte: new Date(y, m - 1, 1), lt: new Date(y, m, 1) };
    }

    return this.prisma.payment.findMany({
      where: {
        deletedAt: null, // ✅ deleted payments stay in the DB for the audit trail
        ...locationFilter(user),
        ...(dateRange && { date: dateRange }),
      },
      include: { members: true },
      omit: hidden,
      orderBy: { date: 'desc' },
    });
  }

  async create(createPaymentDto: CreatePaymentDto, user: LocationScopedUser) {
    const { memberIds, date, value, location } = createPaymentDto;
    assertLocationAccess(location, user);

    const cashRegister = await this.prisma.cashRegister.findUnique({
      where: { location },
    });
    if (!cashRegister) throw new NotFoundException(`Cash register not found`);

    // one timestamp for both the payment and the members' lastPayment, so
    // remove() can tell whether this payment is what set a member's date
    const paidAt = date ? new Date(date) : new Date();

    // ✅ remember each member's current lastPayment, so deleting this payment
    //    can restore it exactly
    const members = await this.prisma.member.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, lastPayment: true },
    });
    const previousLastPayments: PreviousLastPayments = Object.fromEntries(
      members.map((m) => [m.id, m.lastPayment.toISOString()]),
    );

    const [payment] = await this.prisma.$transaction([
      this.prisma.payment.create({
        data: {
          value,
          location,
          date: paidAt,
          cashRegisterId: cashRegister.id,
          createdById: user.id, // ✅ audit trail
          previousLastPayments,
          members: {
            connect: memberIds.map((id) => ({ id })),
          },
        },
        include: { members: true, cashRegister: true },
        omit: hidden,
      }),
      this.prisma.cashRegister.update({
        where: { location },
        data: { balance: { increment: value } }, // ✅ add payment value to balance
      }),
      this.prisma.member.updateMany({
        where: { id: { in: memberIds } },
        data: { lastPayment: paidAt },
      }),
    ]);

    return payment;
  }

  // ✅ a deleted payment is hidden, not erased: it keeps who recorded it and
  //    gains who deleted it and when. The register balance goes back down and
  //    every member this payment marked as paid gets their old date back — so
  //    "record, then delete" can't make someone look paid without a trace.
  async remove(id: number, user: LocationScopedUser) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { members: { select: { id: true, lastPayment: true } } },
    });
    if (!payment || payment.deletedAt)
      throw new NotFoundException(`Payment #${id} not found`);
    assertLocationAccess(payment.location, user);

    const previous = (payment.previousLastPayments ??
      {}) as PreviousLastPayments;

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id },
        data: { deletedAt: new Date(), deletedById: user.id },
      });
      await tx.cashRegister.update({
        where: { id: payment.cashRegisterId },
        data: { balance: { decrement: payment.value } }, // ✅ remove value from balance
      });

      for (const member of payment.members) {
        // a later payment (or a date set at creation) already superseded
        // this one — nothing to undo for this member
        if (member.lastPayment.getTime() !== payment.date.getTime()) continue;

        // newest of: the date before this payment, and any other payment
        const latestOther = await tx.payment.findFirst({
          where: {
            id: { not: id },
            deletedAt: null,
            members: { some: { id: member.id } },
          },
          orderBy: { date: 'desc' },
          select: { date: true },
        });
        const candidates = [
          latestOther?.date,
          previous[member.id] ? new Date(previous[member.id]) : undefined,
        ].filter((d): d is Date => d !== undefined);
        // payments recorded before this change have no saved previous date;
        // with no other payment either, there is nothing to restore it from
        if (candidates.length === 0) continue;

        await tx.member.update({
          where: { id: member.id },
          data: {
            lastPayment: new Date(
              Math.max(...candidates.map((d) => d.getTime())),
            ),
          },
        });
      }
    });

    return { success: true };
  }
}
