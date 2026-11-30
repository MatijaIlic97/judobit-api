// cash-register/cash-register.controller.ts
import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CashRegisterService } from './cash-register.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { CreateRevenueDto } from './dto/create-revenue.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role, Location } from '../generated/prisma/enums.js';

type CashRegisterUser = { id: number; role: Role; location: Location };

// ✅ reject unknown locations with a 400 instead of a Prisma error (500)
const LocationParam = new ParseEnumPipe(Location);

@Controller('cash-registers')
@UseGuards(JwtAuthGuard)
@Roles(Role.ADMIN, Role.HEAD_TRAINER)
export class CashRegisterController {
  constructor(private readonly cashRegisterService: CashRegisterService) {}

  @Get()
  findAll(@Req() req: { user: CashRegisterUser }) {
    return this.cashRegisterService.findAll(req.user);
  }

  @Get(':location')
  findOne(
    @Param('location', LocationParam) location: Location,
    @Req() req: { user: CashRegisterUser },
    @Query('month', new ParseIntPipe({ optional: true })) month?: number,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ) {
    return this.cashRegisterService.findOne(location, req.user, month, year);
  }

  @Post(':location/expenses')
  addExpense(
    @Param('location', LocationParam) location: Location,
    @Body() dto: CreateExpenseDto,
    @Req() req: { user: CashRegisterUser },
  ) {
    return this.cashRegisterService.addExpense(location, dto, req.user);
  }

  @Post(':location/revenues')
  addRevenue(
    @Param('location', LocationParam) location: Location,
    @Body() dto: CreateRevenueDto,
    @Req() req: { user: CashRegisterUser },
  ) {
    return this.cashRegisterService.addRevenue(location, dto, req.user);
  }
}
