import { PartialType } from '@nestjs/mapped-types';
import { CreatePromotionDto } from './create-promotions.dto.js';

// ✅ all fields optional → edit the date, location or candidate list of a
// promotion that hasn't been applied yet. `entries`, when sent, replaces the
// whole list.
export class UpdatePromotionDto extends PartialType(CreatePromotionDto) {}
