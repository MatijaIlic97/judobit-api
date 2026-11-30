// members/dto/filter-members.dto.ts
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { Belt, Location, Group, Gender } from '../../generated/prisma/enums.js';

export class FilterMembersDto {
  @IsEnum(Belt)
  @IsOptional()
  belt?: Belt;

  @IsEnum(Location)
  @IsOptional()
  location?: Location;

  @IsEnum(Group)
  @IsOptional()
  group?: Group;

  @IsEnum(Gender)
  @IsOptional()
  gender?: Gender;

  // Season to read points for; defaults to the current year.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}
