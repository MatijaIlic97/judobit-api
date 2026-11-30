import { Module } from '@nestjs/common';
import { PaymentsService } from './payment.service.js';
import { PaymentsController } from './payment.controller.js';
import { PrismaService } from '../prisma.service.js';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, PrismaService],
})
export class PaymentsModule {}
