import { HttpException, HttpStatus } from '@nestjs/common';
import type {
  ApplicationError,
  ApplicationErrorCode,
} from '../../application/shared/application-error';

const STATUS_BY_CODE: Record<ApplicationErrorCode, HttpStatus> = {
  PRODUCT_NOT_FOUND: HttpStatus.NOT_FOUND,
  TRANSACTION_NOT_FOUND: HttpStatus.NOT_FOUND,
  STOCK_INSUFFICIENT: HttpStatus.CONFLICT,
  INVALID_STATE: HttpStatus.CONFLICT,
  QUANTITY_LIMIT_EXCEEDED: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_QUANTITY: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_AMOUNT: HttpStatus.UNPROCESSABLE_ENTITY,
  PAYMENT_IN_PROGRESS: HttpStatus.CONFLICT,
  PAYMENT_REJECTED: HttpStatus.UNPROCESSABLE_ENTITY,
  PAYMENT_PROVIDER_UNAVAILABLE: HttpStatus.BAD_GATEWAY,
  EVENT_SIGNATURE_INVALID: HttpStatus.UNAUTHORIZED,
  EVENT_MALFORMED: HttpStatus.UNPROCESSABLE_ENTITY,
};

/** Single place where application errors become HTTP responses. */
export function toHttpException(error: ApplicationError): HttpException {
  return new HttpException(
    { code: error.code, message: error.message },
    STATUS_BY_CODE[error.code],
  );
}
