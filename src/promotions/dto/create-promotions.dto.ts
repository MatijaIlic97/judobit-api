import {
  IsDateString,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Belt, Location } from '../../generated/prisma/enums.js';
import { IsEnum, IsInt } from 'class-validator';

export class PromotionEntryDto {
  @IsInt()
  memberId: number;

  @IsEnum(Belt)
  toBelt: Belt;
}

export class CreatePromotionDto {
  @IsDateString()
  @IsOptional()
  date?: string;

  @IsEnum(Location)
  location: Location;

  // A promotion starts life as a date with no candidates; the list of members
  // is built up afterwards, so entries are optional on create.
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => PromotionEntryDto)
  entries?: PromotionEntryDto[];
}
