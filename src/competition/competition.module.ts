// competition/competition.module.ts
import { Module } from '@nestjs/common';
import { CompetitionController } from './competition.controller.js';
import { CompetitionService } from './competition.service.js';
import { PrismaService } from '../prisma.service.js';
import { PointsModule } from '../points/points.module.js';

@Module({
  imports: [PointsModule],
  controllers: [CompetitionController],
  providers: [CompetitionService, PrismaService],
})
export class CompetitionModule {}
