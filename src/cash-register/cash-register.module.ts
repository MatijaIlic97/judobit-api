// cash-register/cash-register.module.ts
import { Module } from '@nestjs/common';
import { CashRegisterController } from './cash-register.controller.js';
import { PrismaService } from '../prisma.service.js';
import { CashRegisterService } from './cash-register.service.js';

@Module({
  controllers: [CashRegisterController],
  providers: [CashRegisterService, PrismaService],
})
export class CashRegisterModule {}
