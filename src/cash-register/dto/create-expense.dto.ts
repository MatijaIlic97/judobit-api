import {
  IsInt,
  IsPositive,
  IsString,
  IsDateString,
  IsOptional,
} from 'class-validator';

export class CreateExpenseDto {
  @IsDateString()
  @IsOptional()
  date?: string;

  // ✅ amounts are always positive — the endpoint decides the direction;
  //    a negative value would flip it and drain or inflate the balance
  @IsInt()
  @IsPositive()
  value: number;

  @IsString()
  description: string;
}
