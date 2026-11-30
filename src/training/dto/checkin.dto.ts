import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class CheckinDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  memberIds: number[];

  // ✅ the secret from the training's QR link
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  code: string;
}
