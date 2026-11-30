import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginDto } from './dto/sign-in.dto.js';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { SetupPasswordDto } from './dto/setup-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { RefreshDto } from './dto/refresh.dto.js';
import { AuthThrottlerGuard } from './guards/auth-throttler/auth-throttler.guard.js';

const MINUTE = 60_000;
// ✅ routes that take a password get a tight budget to stop brute force
const PASSWORD_LIMIT = { default: { limit: 5, ttl: MINUTE } };

// ✅ every auth route is rate limited (60/min unless a route sets its own)
@Controller('auth')
@UseGuards(AuthThrottlerGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Public()
  // 5 per account, and 30 per IP across all accounts
  @Throttle({ ...PASSWORD_LIMIT, perIp: { limit: 30, ttl: MINUTE } })
  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Public()
  // looser: several tabs / requests may refresh at once
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() body: RefreshDto) {
    const result = await this.authService.refresh(body.refreshToken);
    return result;
  }

  @Post('logout')
  logout(@Req() req: { user: { id: number } }) {
    // ✅ derive the user from the verified access token, not the request body,
    //    so logout reliably revokes this user's access + refresh tokens
    return this.authService.logout(req.user.id);
  }

  // auth/auth.controller.ts
  @Public()
  @Throttle(PASSWORD_LIMIT)
  @Post('setup-password')
  setupPassword(@Body() body: SetupPasswordDto) {
    return this.authService.setupPassword(body);
  }

  // ✅ "my account" routes — authenticated, any role; the user is derived from
  //    the verified access token (req.user), never from the request body
  @Get('me')
  getProfile(@Req() req: { user: { id: number } }) {
    return this.authService.getProfile(req.user.id);
  }

  @Patch('me')
  updateProfile(
    @Req() req: { user: { id: number } },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(req.user.id, dto);
  }

  @Throttle(PASSWORD_LIMIT)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  changePassword(
    @Req() req: { user: { id: number } },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(req.user.id, dto);
  }
}
