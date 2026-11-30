// auth/dto/setup-password.dto.ts
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class SetupPasswordDto {
  // the one-time token from the invite link an admin handed out — identifies
  // the account, so knowing someone's email is no longer enough to claim it
  @IsString()
  @IsNotEmpty()
  token: string;

  @IsString()
  @MinLength(8)
  password: string;
}
