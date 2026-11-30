import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma.service.js';
import { MemberService } from './member/member.service.js';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { AuthService } from './auth/auth.service.js';
import { UserModule } from './user/user.module.js';
import { UserService } from './user/user.service.js';
import { JwtService } from '@nestjs/jwt';
import { MemberModule } from './member/member.module.js';
import { TrainingModule } from './training/training.module.js';
import { PaymentsModule } from './payment/payment.module.js';
import { CashRegisterModule } from './cash-register/cash-register.module.js';
import { PromotionsModule } from './promotions/promotions.module.js';
import { CompetitionModule } from './competition/competition.module.js';
import { APP_GUARD } from '@nestjs/core';
import { RolesGuard } from './auth/guards/roles-guard/roles.guard.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth/jwt-auth.guard.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    UserModule,
    MemberModule,
    TrainingModule,
    PaymentsModule,
    CashRegisterModule,
    PromotionsModule,
    CompetitionModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PrismaService,
    MemberService,
    AuthService,
    UserService,
    JwtService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard, // ✅ runs first — populates request.user
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard, // ✅ applies to all routes automatically
    },
  ],
})
export class AppModule {}
