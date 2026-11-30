// competition/competition.controller.ts
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { CompetitionService } from './competition.service.js';
import { CreateCompetitionDto } from './dto/create-competition.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../generated/prisma/enums.js';

@Controller('competition')
@UseGuards(JwtAuthGuard)
@Roles(Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER)
export class CompetitionController {
  constructor(private readonly competitionService: CompetitionService) {}

  @Get()
  findAll() {
    return this.competitionService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.competitionService.findOne(id);
  }

  @Post()
  create(@Body() createCompetitionDto: CreateCompetitionDto) {
    return this.competitionService.create(createCompetitionDto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCompetitionDto: CreateCompetitionDto,
  ) {
    return this.competitionService.update(id, updateCompetitionDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.competitionService.remove(id);
  }
}
