import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class PayTransactionDto {
  /** One-time token produced in the browser by the provider; never a card number. */
  @IsString()
  @IsNotEmpty()
  cardToken: string;

  @IsString()
  @IsNotEmpty()
  acceptanceToken: string;

  @IsString()
  @IsNotEmpty()
  personalDataAuthToken: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 36 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number = 1;
}
