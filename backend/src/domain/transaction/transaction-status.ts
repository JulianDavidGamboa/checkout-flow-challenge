import { domainError } from '../shared/domain-error';
import type { DomainError } from '../shared/domain-error';
import { err, ok } from '../shared/result';
import type { Result } from '../shared/result';

export const TRANSACTION_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'ERROR',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export type FinalStatus = Exclude<TransactionStatus, 'PENDING'>;

export const isTerminal = (status: TransactionStatus): boolean =>
  status !== 'PENDING';

/** PENDING -> APPROVED | DECLINED | ERROR. Final states are immutable. */
export function transitionStatus(
  from: TransactionStatus,
  to: TransactionStatus,
): Result<TransactionStatus, DomainError> {
  if (from === 'PENDING' && isTerminal(to)) {
    return ok(to);
  }
  return err(
    domainError(
      'INVALID_TRANSITION',
      `Cannot move a transaction from ${from} to ${to}`,
    ),
  );
}
