// training/dto/filter-trainings.dto.ts
import { IsDateString, IsOptional } from 'class-validator';

// Optional date window for GET /training; without it every training is returned.
export class FilterTrainingsDto {
  /** Inclusive lower bound, ISO 8601. */
  @IsOptional()
  @IsDateString()
  from?: string;

  /** Exclusive upper bound, ISO 8601. */
  @IsOptional()
  @IsDateString()
  to?: string;
}
