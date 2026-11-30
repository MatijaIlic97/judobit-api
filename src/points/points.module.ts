// points/points.module.ts
import { Module } from '@nestjs/common';
import { PointsService } from './points.service.js';
import { PrismaService } from '../prisma.service.js';

@Module({
  providers: [PointsService, PrismaService],
  exports: [PointsService],
})
export class PointsModule {}
