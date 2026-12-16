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

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number = 1;
}
