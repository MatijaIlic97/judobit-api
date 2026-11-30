import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { MemberService } from './member.service.js';
import { Member } from '../generated/prisma/client.js';
import { CreateMemberDto } from './dto/create-member.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import { FilterMembersDto } from './dto/filter-members.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../generated/prisma/enums.js';

@Controller('members')
@UseGuards(JwtAuthGuard)
@Roles(Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER)
export class MemberController {
  constructor(private readonly memberService: MemberService) {}

  @Get()
  async getMembers(@Query() filters: FilterMembersDto) {
    return this.memberService.members(filters);
  }

  @Get('leaderboard')
  @Roles(Role.MEMBER, Role.PARENT, Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER)
  async getLeaderboard(@Query() filters: FilterMembersDto) {
    return this.memberService.leaderboard(filters);
  }

  @Get('my-children')
  @Roles(Role.PARENT)
  async getMyChildren(@Req() req: { user: { id: number } }) {
    return this.memberService.myChildren(req.user.id);
  }

  @Get('me')
  @Roles(Role.MEMBER)
  async getMe(@Req() req: { user: { id: number } }) {
    return this.memberService.me(req.user.id);
  }

  @Post()
  async createMember(
    @Body() createMemberDto: CreateMemberDto,
  ): Promise<Member> {
    return this.memberService.createMember(createMemberDto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMemberDto: UpdateMemberDto,
  ) {
    return this.memberService.update(id, updateMemberDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.memberService.remove(id);
  }

  @Get(':id/stats')
  @Roles(Role.MEMBER, Role.PARENT, Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER)
  getStats(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: { id: number; role: Role } },
  ) {
    return this.memberService.getStats(id, req.user);
  }
}
