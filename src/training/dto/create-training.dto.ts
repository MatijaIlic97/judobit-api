import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';
import { Group, Location } from '../../generated/prisma/enums.js';

export class CreateTrainingDto {
  @IsEnum(Location)
  location: Location;

  @IsEnum(Group)
  group: Group;

  @IsDateString()
  date: string;

  @IsString()
  description: string;

  @IsArray()
  @IsInt({ each: true })
  @IsOptional()
  memberIDs: number[];
}
