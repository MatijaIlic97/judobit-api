// auth/dto/update-profile.dto.ts
import { IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { Location } from '../../generated/prisma/enums.js';

// ✅ a user editing their own account — note role is intentionally NOT here,
//    so users can't escalate their own permissions
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsString()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEnum(Location)
  location?: Location;
}
