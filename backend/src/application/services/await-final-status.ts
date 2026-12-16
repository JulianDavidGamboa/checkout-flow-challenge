import { ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type {
  GatewayError,
  PaymentGateway,
  ProviderTransaction,
} from '../ports/payment-gateway';

export interface PollOptions {
  /** Maximum number of reads, including the first. */
  readonly attempts: number;
  readonly intervalMs: number;
}

export type Sleep = (ms: number) => Promise<void>;

export const defaultSleep: Sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Reads the provider transaction until it leaves PENDING. After the last attempt the PENDING read
 * is returned as a success: the caller keeps the transaction PENDING and the webhook reconciles it.
 */
export async function awaitFinalStatus(
  gateway: PaymentGateway,
  providerTransactionId: string,
  options: PollOptions,
  sleep: Sleep = defaultSleep,
): AsyncResult<ProviderTransaction, GatewayError> {
  let last: ProviderTransaction | undefined;

  for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
    const result = await gateway.getTransaction(providerTransactionId);
    if (!result.ok) return result;
    last = result.value;
    if (last.status !== 'PENDING') return result;
    if (attempt < options.attempts) await sleep(options.intervalMs);
  }

  return ok(last as ProviderTransaction);
}
