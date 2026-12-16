import type {
  DomainError,
  DomainErrorCode,
} from '../../domain/shared/domain-error';
import type { GatewayError } from '../ports/payment-gateway';

export type ApplicationErrorCode =
  | 'PRODUCT_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'STOCK_INSUFFICIENT'
  | 'QUANTITY_LIMIT_EXCEEDED'
  | 'INVALID_QUANTITY'
  | 'INVALID_AMOUNT'
  | 'INVALID_STATE'
  | 'PAYMENT_IN_PROGRESS'
  | 'PAYMENT_REJECTED'
  | 'PAYMENT_PROVIDER_UNAVAILABLE'
  | 'EVENT_SIGNATURE_INVALID'
  | 'EVENT_MALFORMED';

export interface ApplicationError {
  readonly code: ApplicationErrorCode;
  readonly message: string;
}

export const applicationError = (
  code: ApplicationErrorCode,
  message: string,
): ApplicationError => ({ code, message });

const CODE_BY_DOMAIN_CODE: Record<DomainErrorCode, ApplicationErrorCode> = {
  INVALID_QUANTITY: 'INVALID_QUANTITY',
  INVALID_MONEY: 'INVALID_AMOUNT',
  INVALID_TRANSITION: 'INVALID_STATE',
};

export const fromDomainError = (error: DomainError): ApplicationError =>
  applicationError(CODE_BY_DOMAIN_CODE[error.code], error.message);

/** A provider rejection is the customer's/ours to fix (422); everything else is an upstream fault (502). */
export const fromGatewayError = (error: GatewayError): ApplicationError =>
  error.kind === 'VALIDATION'
    ? applicationError('PAYMENT_REJECTED', error.messages[0] ?? error.message)
    : applicationError(
        'PAYMENT_PROVIDER_UNAVAILABLE',
        'The payment provider is not available right now',
      );
