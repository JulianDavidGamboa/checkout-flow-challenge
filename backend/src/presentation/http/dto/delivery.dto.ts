import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Trim } from './trim';

export class DeliveryDto {
  @Trim()
  @IsString()
  @Length(5, 200)
  address: string;

  @Trim()
  @IsString()
  @Length(2, 100)
  city: string;

  @Trim()
  @IsString()
  @Length(2, 100)
  region: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
