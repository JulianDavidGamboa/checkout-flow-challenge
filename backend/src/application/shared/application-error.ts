export type ApplicationErrorCode = 'PRODUCT_NOT_FOUND';

export interface ApplicationError {
  readonly code: ApplicationErrorCode;
  readonly message: string;
}

export const applicationError = (
  code: ApplicationErrorCode,
  message: string,
): ApplicationError => ({
  code,
  message,
});
