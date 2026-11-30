import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto.js';

// ✅ all fields optional → frontend can edit any subset of the user
export class UpdateUserDto extends PartialType(CreateUserDto) {}
