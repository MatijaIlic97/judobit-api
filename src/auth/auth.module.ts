import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtModule } from '@nestjs/jwt';
import jwtConfig from './config/jwt.config.js';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from '../prisma.service.js';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    ConfigModule.forFeature(jwtConfig),
    // default budget for the auth routes; tighter per-route limits are set
    // with @Throttle in AuthController
    ThrottlerModule.forRoot([
      // counted per user / per IP + email (see AuthThrottlerGuard)
      { name: 'default', ttl: 60_000, limit: 60 },
      // ✅ counted per IP alone, whatever the email — stops one IP trying a
      //    common password against every account (password spraying)
      {
        name: 'perIp',
        ttl: 60_000,
        limit: 300,
        getTracker: (req: { ip?: string }) => req.ip ?? 'unknown',
      },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, PrismaService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
