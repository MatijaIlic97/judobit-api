import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from 'argon2';
import { randomBytes } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service.js';
import { LoginDto } from './dto/sign-in.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { User } from '../generated/prisma/client.js';
import { SetupPasswordDto } from './dto/setup-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { hashToken } from './token-hash.js';

// ✅ shared shape for "my account" responses — never leaks password / tokens
const profileSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  location: true,
  createdAt: true,
} as const;

// ✅ a throwaway hash with the same argon2 settings as real passwords. Failed
//    logins check against it when there's no real hash to check, so every
//    failure takes as long as a wrong password and response time can't reveal
//    which emails have accounts.
const dummyPasswordHash = hash(randomBytes(32).toString('hex'));

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });

    // ✅ an unknown email, or an account that hasn't been set up yet, looks
    //    exactly like a wrong password — same message, same time — so this
    //    route can't be used to find accounts. Unclaimed accounts get in
    //    through their invite link instead.
    if (!user || user.password === '') {
      await verify(await dummyPasswordHash, loginDto.password);
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await verify(user.password, loginDto.password);
    if (!passwordValid) throw new UnauthorizedException('Invalid credentials');

    return this.generateTokens(user);
  }

  async validateJwtUser(payload: {
    sub: number;
    email: string;
    role: Role;
    tokenVersion: number;
  }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) throw new UnauthorizedException('User not found');

    // ✅ revoke access tokens issued before the latest logout / token bump
    if (payload.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException('Token has been revoked');
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      location: user.location,
    }; // ✅ attached to request.user
  }

  // auth/auth.service.ts
  async setupPassword(dto: SetupPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { setupTokenHash: hashToken(dto.token) },
    });

    // ✅ one message for every failure — unknown, expired or already used —
    //    so the response reveals nothing about the account
    if (
      !user ||
      user.password !== '' ||
      !user.setupTokenExpiresAt ||
      user.setupTokenExpiresAt < new Date()
    ) {
      throw new UnauthorizedException('Invalid or expired setup link');
    }

    const hashedPassword = await hash(dto.password);

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        // ✅ burn the token so the link can't be used a second time
        setupTokenHash: null,
        setupTokenExpiresAt: null,
      },
    });

    return this.generateTokens(updatedUser); // ✅ log them in immediately after setup
  }

  // ✅ the logged-in user's own profile (any role) — derived from the access token
  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: profileSelect,
    });

    if (!user) throw new NotFoundException('User not found');

    return user;
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // ✅ guard the unique email when it's being changed
    if (dto.email && dto.email !== user.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });
      if (existing)
        throw new ConflictException('User with this email already exists');
    }

    // ✅ list the editable fields explicitly — never pass the DTO to Prisma, so
    //    role / password / tokenVersion can't be changed through this route
    const { firstName, lastName, email, location } = dto;

    return this.prisma.user.update({
      where: { id: userId },
      data: { firstName, lastName, email, location },
      select: profileSelect,
    });
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (user.password === '')
      throw new BadRequestException('Account password has not been set up yet');

    const valid = await verify(user.password, dto.currentPassword);
    if (!valid)
      throw new UnauthorizedException('Current password is incorrect');

    const hashedPassword = await hash(dto.newPassword);

    // ✅ a password change ends every other session: bumping tokenVersion
    //    rejects all outstanding access tokens, and generateTokens below
    //    overwrites the stored refresh token, so old ones stop working too
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword, tokenVersion: { increment: 1 } },
    });

    // the device that made the change stays logged in with fresh tokens
    return { success: true, ...(await this.generateTokens(updatedUser)) };
  }

  async refresh(refreshToken: string) {
    // ✅ check the signature first, so forged or garbage tokens never reach
    //    the database
    try {
      this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // ✅ the DB only holds a hash of the refresh token (see generateTokens)
    const user = await this.prisma.user.findFirst({
      where: { refreshToken: hashToken(refreshToken) },
    });

    if (
      !user ||
      !user.refreshTokenExpiresAt ||
      user.refreshTokenExpiresAt < new Date() // ✅ check expiry
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // ✅ rotate: issue a brand-new refresh token; the old one is overwritten
    //    in the DB below and can never be replayed again
    const result = await this.generateTokens(user);
    return result;
  }

  async logout(userId: number) {
    // ✅ bump tokenVersion → all outstanding access tokens for this user are
    //    rejected by validateJwtUser, and clear the stored refresh token
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refreshToken: null,
        refreshTokenExpiresAt: null,
        tokenVersion: { increment: 1 },
      },
    });
    return { success: true };
  }

  private async generateTokens(user: User) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: '7d',
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        // ✅ store only the hash — a leaked DB can't be replayed as sessions
        refreshToken: hashToken(refreshToken),
        refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const result = {
      accessToken,
      refreshToken,
      user: {
        id: String(user.id),
        email: user.email,
        role: user.role,
      },
    };

    return result;
  }
}
