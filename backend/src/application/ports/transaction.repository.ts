import type {
  NewTransaction,
  Transaction,
} from '../../domain/transaction/transaction';

export interface UnsuccessfulOutcome {
  readonly status: 'DECLINED' | 'ERROR';
  /** Raw provider status, kept for reconciliation (it can differ from ours). */
  readonly providerStatus: string;
  readonly failureReason: string | null;
}

export interface SettledOutcome {
  readonly transaction: Transaction;
  readonly deliveryId: string | null;
}

export type ApprovedSettlement =
  | { kind: 'SETTLED'; transaction: Transaction; deliveryId: string }
  /** Someone else (a concurrent request or the webhook) already finished it. */
  | {
      kind: 'ALREADY_FINAL';
      transaction: Transaction;
      deliveryId: string | null;
    }
  /** Stock ran out after the customer paid. Nothing was written. */
  | { kind: 'STOCK_UNAVAILABLE' };

export interface TransactionRepository {
  createPending(input: NewTransaction): Promise<Transaction>;
  findById(id: string): Promise<Transaction | null>;
  findByReference(reference: string): Promise<Transaction | null>;

  /**
   * Atomically claims the right to charge. Succeeds only while the transaction is PENDING, has no
   * provider transaction yet and no live claim (claims older than `staleAfterMs` are ignored).
   */
  claimForPayment(id: string, staleAfterMs: number): Promise<boolean>;
  /** Frees a claim after a failed charge so the customer can retry. No-op once charged. */
  releasePaymentClaim(id: string): Promise<void>;
  attachProviderTransaction(
    id: string,
    providerTransactionId: string,
  ): Promise<void>;

  /**
   * One DB transaction: PENDING -> APPROVED, stock decrement (`WHERE stock >= quantity`) and
   * delivery creation. Idempotent: a transaction that is no longer PENDING is returned untouched.
   */
  settleApproved(
    id: string,
    providerStatus: string,
  ): Promise<ApprovedSettlement>;
  /** PENDING -> DECLINED | ERROR. Idempotent. No stock change, no delivery. */
  settleUnsuccessful(
    id: string,
    outcome: UnsuccessfulOutcome,
  ): Promise<SettledOutcome>;

  findDeliveryId(transactionId: string): Promise<string | null>;
}

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');
