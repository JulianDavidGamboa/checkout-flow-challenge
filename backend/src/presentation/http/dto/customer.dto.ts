import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Trim, TrimLowercase } from './trim';

export class CustomerDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  fullName: string;

  @TrimLowercase()
  @IsEmail()
  @MaxLength(254)
  email: string;

  /** Colombian mobile number: 10 digits starting with 3. */
  @Trim()
  @Matches(/^3\d{9}$/, {
    message: 'phone must be a 10 digit Colombian mobile number',
  })
  phone: string;
}
