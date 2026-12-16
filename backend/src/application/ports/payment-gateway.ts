import type { Money } from '../../domain/money/money';
import type { AsyncResult } from '../../domain/shared/result';

export interface AcceptanceDocument {
  /** Single-use pre-signed token. Fetch a fresh pair for every payment attempt. */
  readonly token: string;
  /** Link to the document the customer must explicitly accept. */
  readonly permalink: string;
}

export interface AcceptanceTokens {
  readonly acceptanceToken: AcceptanceDocument;
  readonly personalDataAuth: AcceptanceDocument;
}

export interface ChargeRequest {
  readonly reference: string;
  readonly amount: Money;
  readonly currency: string;
  readonly customerEmail: string;
  /** Token produced in the browser by the provider; the card itself never reaches us. */
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export const PROVIDER_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'ERROR',
] as const;
export type ProviderStatus = (typeof PROVIDER_STATUSES)[number];

export interface ProviderTransaction {
  readonly id: string;
  readonly status: ProviderStatus;
  readonly statusMessage: string | null;
}

/**
 * VALIDATION: the provider rejected the input (not retryable).
 * AUTH: our credentials are wrong. NOT_FOUND: unknown provider transaction.
 * UNAVAILABLE: network failure, timeout or 5xx.
 */
export type GatewayErrorKind =
  'VALIDATION' | 'AUTH' | 'NOT_FOUND' | 'UNAVAILABLE';

export interface GatewayError {
  readonly kind: GatewayErrorKind;
  readonly message: string;
  /** Provider messages safe to show to the customer. */
  readonly messages: readonly string[];
}

export interface PaymentGateway {
  getAcceptanceTokens(): AsyncResult<AcceptanceTokens, GatewayError>;
  /** Never retried automatically: a retry could charge twice. */
  charge(
    request: ChargeRequest,
  ): AsyncResult<ProviderTransaction, GatewayError>;
  getTransaction(
    providerTransactionId: string,
  ): AsyncResult<ProviderTransaction, GatewayError>;
}

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
