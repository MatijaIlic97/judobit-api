import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { createSetupToken } from '../auth/setup-token.js';

// ✅ credentials / tokens that must never be sent back to the client
const secretFields = {
  password: true,
  refreshToken: true,
  refreshTokenExpiresAt: true,
  setupTokenHash: true,
  setupTokenExpiresAt: true,
} as const;

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
        location: true,
        children: true,
        // ✅ never return password or refreshToken
        password: false,
        refreshToken: false,
        refreshTokenExpiresAt: false,
      },
    });
  }

  async create(createUserDto: CreateUserDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: createUserDto.email },
    });
    if (existing)
      throw new ConflictException('User with this email already exists');

    const childrenIds = createUserDto.childrenIds ?? [];
    await this.assertChildren(childrenIds, createUserDto.role);

    const memberId = createUserDto.memberId;
    if (memberId !== undefined)
      await this.assertMemberProfile(memberId, createUserDto.role);

    // ✅ the account is claimed through an invite link built from this token;
    //    it's returned once here and only its hash is kept
    const setup = createSetupToken();

    const user = await this.prisma.user.create({
      data: {
        email: createUserDto.email,
        role: createUserDto.role,
        password: '',
        setupTokenHash: setup.hash,
        setupTokenExpiresAt: setup.expiresAt,
        firstName: createUserDto.firstName,
        lastName: createUserDto.lastName,
        location: createUserDto.location,
        children:
          childrenIds.length > 0
            ? { connect: childrenIds.map((id) => ({ id })) }
            : undefined,
        memberProfile:
          memberId !== undefined ? { connect: { id: memberId } } : undefined,
      },
      include: { children: true, memberProfile: true },
      omit: secretFields,
    });

    return {
      ...user,
      setupToken: setup.token,
      setupTokenExpiresAt: setup.expiresAt,
    };
  }

  // ✅ new invite link for an account that hasn't been set up yet (the old
  //    one expired or got lost) — replaces, and so invalidates, the old token
  async regenerateInvite(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    if (user.password !== '')
      throw new ConflictException('This account has already been set up');

    const setup = createSetupToken();
    await this.prisma.user.update({
      where: { id },
      data: {
        setupTokenHash: setup.hash,
        setupTokenExpiresAt: setup.expiresAt,
      },
    });

    return { setupToken: setup.token, setupTokenExpiresAt: setup.expiresAt };
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);

    // ✅ guard the unique email when it's being changed
    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: updateUserDto.email },
      });
      if (existing)
        throw new ConflictException('User with this email already exists');
    }

    // ✅ the same rules as create(), checked against the role the user will
    //    have after this update
    const {
      firstName,
      lastName,
      email,
      location,
      role,
      childrenIds,
      memberId,
    } = updateUserDto;
    const newRole = role ?? user.role;
    if (childrenIds !== undefined)
      await this.assertChildren(childrenIds, newRole);
    if (memberId !== undefined)
      await this.assertMemberProfile(memberId, newRole, id);

    return this.prisma.user.update({
      where: { id },
      // ✅ explicit fields only — the DTO also carries childrenIds / memberId,
      //    which are links, not columns
      data: {
        firstName,
        lastName,
        email,
        location,
        role,
        // `childrenIds`, when sent, replaces the whole list ([] clears it)
        ...(childrenIds && {
          children: { set: childrenIds.map((childId) => ({ id: childId })) },
        }),
        ...(memberId !== undefined && {
          memberProfile: { connect: { id: memberId } },
        }),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        location: true,
        createdAt: true,
      },
    });
  }

  /** children must exist, and only a PARENT may have any */
  private async assertChildren(childrenIds: number[], role: Role) {
    if (childrenIds.length === 0) return;
    if (role !== Role.PARENT)
      throw new BadRequestException(
        'Only users with the PARENT role can have children',
      );

    const members = await this.prisma.member.findMany({
      where: { id: { in: childrenIds } },
      select: { id: true },
    });
    if (members.length !== childrenIds.length)
      throw new NotFoundException('One or more children members not found');
  }

  /**
   * the member profile must exist, only a MEMBER may be linked to one, and it
   * can't already belong to someone else (`userId` = the account being edited)
   */
  private async assertMemberProfile(
    memberId: number,
    role: Role,
    userId?: number,
  ) {
    if (role !== Role.MEMBER)
      throw new BadRequestException(
        'Only users with the MEMBER role can be linked to a member profile',
      );

    const member = await this.prisma.member.findUnique({
      where: { id: memberId },
      select: { id: true, userId: true },
    });
    if (!member) throw new NotFoundException('Member profile not found');
    if (member.userId !== null && member.userId !== userId)
      throw new ConflictException(
        'This member profile is already linked to another account',
      );
  }

  async remove(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return this.prisma.user.delete({ where: { id }, omit: secretFields });
  }

  async findByEmail(email: string) {
    return await this.prisma.user.findUnique({
      where: {
        email,
      },
    });
  }

  async findOne(userId: number) {
    return await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
  }
}
