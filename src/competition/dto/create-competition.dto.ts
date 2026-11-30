import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ParticipantDto {
  @IsInt()
  memberId: number;

  // weight category the member competed in (e.g. "-60kg")
  @IsString()
  category: string;
}

export class MatchDto {
  @IsInt()
  memberId: number;

  @IsBoolean()
  @IsOptional()
  won?: boolean;

  @IsString()
  @IsOptional()
  opponent?: string;
}

export class CreateCompetitionDto {
  @IsString()
  name: string;

  @IsDateString()
  @IsOptional()
  date?: string;

  @IsString()
  @IsOptional()
  location?: string;

  // members who participated, with the category each competed in
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ParticipantDto)
  participants: ParticipantDto[];

  // matches played at the competition (each flags whether the member won)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MatchDto)
  @IsOptional()
  matches?: MatchDto[];
}
