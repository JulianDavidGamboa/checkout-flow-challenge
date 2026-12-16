import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Max,
  Min,
} from 'class-validator';

/** Provider tokens are short opaque strings; cap them so a body cannot smuggle megabytes upstream. */
const MAX_TOKEN_LENGTH = 512;

export class PayTransactionDto {
  /** One-time token produced in the browser by the provider; never a card number. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_TOKEN_LENGTH)
  cardToken: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_TOKEN_LENGTH)
  acceptanceToken: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_TOKEN_LENGTH)
  personalDataAuthToken: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 36 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number = 1;
}
