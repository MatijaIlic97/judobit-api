import { IsDateString, IsEnum, IsNumber, IsString } from 'class-validator';
import { Belt, Gender, Group, Location } from '../../generated/prisma/enums.js';

export class UpdateMemberDto {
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

  // lastPayment is intentionally not editable here: it changes only when a
  // payment is recorded or deleted, so nobody can mark a member as paid
  // without a payment on record. (The whitelist drops it if a form sends it.)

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
