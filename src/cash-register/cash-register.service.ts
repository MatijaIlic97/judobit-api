// cash-register/cash-register.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { Location } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma.service.js';
import {
  assertLocationAccess,
  locationFilter,
  LocationScopedUser,
} from '../auth/location-access.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { CreateRevenueDto } from './dto/create-revenue.dto.js';

type CashRegisterUser = LocationScopedUser;

@Injectable()
export class CashRegisterService {
  constructor(private prisma: PrismaService) {}

  findAll(user: CashRegisterUser) {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    return this.prisma.cashRegister.findMany({
      // ✅ head trainers see only their location; admins see all
      where: locationFilter(user),
      include: {
        payments: {
          // ✅ deleted payments are kept for the audit trail, never listed
          where: { deletedAt: null, date: { gte: startOfMonth } },
          omit: { previousLastPayments: true },
          orderBy: { date: 'desc' },
          include: { members: true },
        },
        expenses: {
          where: { date: { gte: startOfMonth } },
          orderBy: { date: 'desc' },
        },
        revenues: {
          where: { date: { gte: startOfMonth } },
          orderBy: { date: 'desc' },
        },
      },
    });
  }

  async findOne(
    location: Location,
    user: CashRegisterUser,
    month?: number,
    year?: number,
  ) {
    assertLocationAccess(location, user);
    const now = new Date();
    const m = month ?? now.getMonth() + 1;
    const y = year ?? now.getFullYear();

    const startDate = new Date(y, m - 1, 1);
    const endDate = new Date(y, m, 1);

    const cashRegister = await this.prisma.cashRegister.findUnique({
      where: { location },
      include: {
        payments: {
          where: { deletedAt: null, date: { gte: startDate, lt: endDate } },
          omit: { previousLastPayments: true },
          orderBy: { date: 'desc' },
          include: { members: true },
        },
        expenses: {
          where: { date: { gte: startDate, lt: endDate } },
          orderBy: { date: 'desc' },
        },
        revenues: {
          where: { date: { gte: startDate, lt: endDate } },
          orderBy: { date: 'desc' },
        },
      },
    });
    if (!cashRegister)
      throw new NotFoundException(`Cash register for ${location} not found`);
    return cashRegister;
  }

  async addExpense(
    location: Location,
    dto: CreateExpenseDto,
    user: CashRegisterUser,
  ) {
    assertLocationAccess(location, user);
    const cashRegister = await this.prisma.cashRegister.findUnique({
      where: { location },
    });
    if (!cashRegister)
      throw new NotFoundException(`Cash register for ${location} not found`);

    const [expense] = await this.prisma.$transaction([
      this.prisma.expense.create({
        data: {
          date: dto.date ? new Date(dto.date) : new Date(),
          value: dto.value,
          description: dto.description,
          cashRegisterId: cashRegister.id,
          createdById: user.id, // ✅ audit trail
        },
      }),
      this.prisma.cashRegister.update({
        where: { id: cashRegister.id },
        data: { balance: { decrement: dto.value } },
      }),
    ]);

    return expense;
  }

  async addRevenue(
    location: Location,
    dto: CreateRevenueDto,
    user: CashRegisterUser,
  ) {
    assertLocationAccess(location, user);
    const cashRegister = await this.prisma.cashRegister.findUnique({
      where: { location },
    });
    if (!cashRegister)
      throw new NotFoundException(`Cash register for ${location} not found`);

    const [revenue] = await this.prisma.$transaction([
      this.prisma.revenue.create({
        data: {
          date: dto.date ? new Date(dto.date) : new Date(),
          value: dto.value,
          description: dto.description,
          cashRegisterId: cashRegister.id,
          createdById: user.id, // ✅ audit trail
        },
      }),
      this.prisma.cashRegister.update({
        where: { id: cashRegister.id },
        data: { balance: { increment: dto.value } },
      }),
    ]);

    return revenue;
  }
}
