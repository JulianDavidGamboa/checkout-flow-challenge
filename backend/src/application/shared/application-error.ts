import type {
  DomainError,
  DomainErrorCode,
} from '../../domain/shared/domain-error';

export type ApplicationErrorCode =
  | 'PRODUCT_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'STOCK_INSUFFICIENT'
  | 'QUANTITY_LIMIT_EXCEEDED'
  | 'INVALID_QUANTITY'
  | 'INVALID_AMOUNT'
  | 'INVALID_STATE';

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
