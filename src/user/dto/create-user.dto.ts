import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';
import { Location, Role } from '../../generated/prisma/enums.js';

export class CreateUserDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsString()
  @IsEmail()
  email: string;

  @IsEnum(Location)
  location: Location;

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  childrenIds?: number[];

  // For a MEMBER-role user: the member record this account represents.
  @IsOptional()
  @IsInt()
  memberId?: number;
}
