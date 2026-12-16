import type { Result } from '../../domain/shared/result';

export interface PaymentEventTransaction {
  /** The provider's transaction id. */
  readonly id: string;
  /** Our reference: the only identifier we know before the provider id is stored. */
  readonly reference: string;
  /** Raw provider status (APPROVED, DECLINED, ERROR, VOIDED, ...). */
  readonly status: string;
  readonly amountCents: number;
}

export interface VerifiedPaymentEvent {
  readonly event: string;
  /** Present only for `transaction.updated` events. */
  readonly transaction: PaymentEventTransaction | null;
}

export type EventRejection = 'INVALID_SIGNATURE' | 'MALFORMED';

/** Proves an incoming event came from the provider before anything in it is trusted. */
export interface PaymentEventVerifier {
  verify(
    body: unknown,
    checksumHeader: string | undefined,
  ): Result<VerifiedPaymentEvent, EventRejection>;
}

export const PAYMENT_EVENT_VERIFIER = Symbol('PaymentEventVerifier');
