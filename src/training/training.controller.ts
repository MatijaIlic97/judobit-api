import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  ParseIntPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TrainingService } from './training.service.js';
import { CreateTrainingDto } from './dto/create-training.dto.js';
import { UpdateTrainingDto } from './dto/update-training.dto.js';
import { CheckinDto } from './dto/checkin.dto.js';
import { PaginateTrainingsDto } from './dto/paginate-trainings.dto.js';
import { FilterTrainingsDto } from './dto/filter-trainings.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../generated/prisma/enums.js';

@Controller('training')
@UseGuards(JwtAuthGuard)
@Roles(Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER) // ✅ training management is trainer/admin only
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Post()
  create(@Body() createTrainingDto: CreateTrainingDto) {
    return this.trainingService.create(createTrainingDto);
  }

  // ✅ optional ?from=&to= window; without it, every training
  @Get()
  findAll(@Query() query: FilterTrainingsDto) {
    return this.trainingService.findAll(query.from, query.to);
  }

  // ✅ declared before ':id' — otherwise ':id' would capture "paged"
  @Get('paged')
  findPage(@Query() query: PaginateTrainingsDto) {
    return this.trainingService.findPage(query.page, query.pageSize);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.trainingService.findOne(id);
  }

  @Get(':id/checkin')
  @Roles(Role.MEMBER, Role.PARENT, Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER) // ✅ members/parents may view check-in
  getCheckin(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: { id: number; role: Role } },
  ) {
    return this.trainingService.getCheckin(id, req.user);
  }

  @Post(':id/checkin')
  @Roles(Role.MEMBER, Role.PARENT, Role.TRAINER, Role.ADMIN, Role.HEAD_TRAINER) // ✅ members/parents may check in
  checkin(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CheckinDto,
    @Req() req: { user: { id: number; role: Role } },
  ) {
    return this.trainingService.checkin(id, dto.memberIds, dto.code, req.user);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTrainingDto: UpdateTrainingDto,
  ) {
    return this.trainingService.update(+id, updateTrainingDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.trainingService.remove(id);
  }
}
