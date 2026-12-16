export type DomainErrorCode =
  'INVALID_MONEY' | 'INVALID_QUANTITY' | 'INVALID_TRANSITION';

export interface DomainError {
  readonly code: DomainErrorCode;
  readonly message: string;
}

export const domainError = (
  code: DomainErrorCode,
  message: string,
): DomainError => ({
  code,
  message,
});
