import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payment.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { FilterPaymentsDto } from './dto/filter-payments.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../generated/prisma/enums.js';
import { LocationScopedUser } from '../auth/location-access.js';

@Controller('payments')
@UseGuards(JwtAuthGuard)
@Roles(Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  findAll(
    @Req() req: { user: LocationScopedUser },
    @Query() query: FilterPaymentsDto,
  ) {
    return this.paymentsService.findAll(req.user, query.month, query.year);
  }

  @Post()
  create(
    @Body() createPaymentDto: CreatePaymentDto,
    @Req() req: { user: LocationScopedUser },
  ) {
    return this.paymentsService.create(createPaymentDto, req.user);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: LocationScopedUser },
  ) {
    return this.paymentsService.remove(id, req.user);
  }
}
