import { IsDateString, IsEnum, IsNumber, IsString } from 'class-validator';
import { Belt, Gender, Group, Location } from '../../generated/prisma/enums.js';

export class CreateMemberDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsDateString()
  dob: string;

  @IsDateString()
  startDate: string;

  @IsEnum(Belt)
  belt: Belt;

  @IsDateString()
  lastPromotion: string;

  @IsString()
  phoneNumber: string;

  @IsEnum(Location)
  location: Location;

  @IsString()
  parentName: string;

  @IsString()
  parentPhoneNumber: string;

  @IsDateString()
  lastPayment: string;

  @IsString()
  picture: string;

  @IsDateString()
  lastMedicalCheck: string;

  @IsDateString()
  lastRegistrationDate: string;

  @IsNumber()
  weight: number;

  @IsEnum(Group)
  group: Group;

  @IsEnum(Gender)
  gender: Gender;
}
