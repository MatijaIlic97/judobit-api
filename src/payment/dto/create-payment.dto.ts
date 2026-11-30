import {
  IsInt,
  IsPositive,
  IsArray,
  IsDateString,
  IsOptional,
  IsEnum,
} from 'class-validator';
import { Location } from '../../generated/prisma/enums.js';

export class CreatePaymentDto {
  @IsDateString()
  @IsOptional()
  date?: string; // defaults to now() if not provided

  // ✅ amounts are always positive — the endpoint decides the direction;
  //    a negative value would flip it and drain or inflate the balance
  @IsInt()
  @IsPositive()
  value: number;

  @IsEnum(Location)
  location: Location;

  @IsArray()
  @IsInt({ each: true })
  memberIds: number[];
}
