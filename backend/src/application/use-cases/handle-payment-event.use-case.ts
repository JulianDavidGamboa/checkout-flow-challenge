import { err, ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { PaymentEventVerifier } from '../ports/payment-event-verifier';
import type { TransactionRepository } from '../ports/transaction.repository';
import {
  settleFromProvider,
  toFinalProviderStatus,
} from '../services/settle-from-provider';
import { applicationError } from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';

export interface HandlePaymentEventInput {
  body: unknown;
  checksumHeader: string | undefined;
}

export type IgnoredReason =
  'UNSUPPORTED_EVENT' | 'NOT_FINAL' | 'UNKNOWN_REFERENCE' | 'AMOUNT_MISMATCH';

export type EventOutcome =
  | { result: 'SETTLED'; status: string }
  | { result: 'IGNORED'; reason: IgnoredReason };

const ignored = (reason: IgnoredReason): EventOutcome => ({
  result: 'IGNORED',
  reason,
});

/**
 * Reconciles our transaction with a provider event. Only a signature-verified event is trusted.
 * Ignored events are still acknowledged (the provider retries anything but a 200), and replays
 * are harmless: a transaction that is already final is never changed.
 */
export class HandlePaymentEventUseCase {
  constructor(
    private readonly verifier: PaymentEventVerifier,
    private readonly transactions: TransactionRepository,
  ) {}

  async execute(
    input: HandlePaymentEventInput,
  ): AsyncResult<EventOutcome, ApplicationError> {
    const verified = this.verifier.verify(input.body, input.checksumHeader);
    if (!verified.ok) {
      return verified.error === 'INVALID_SIGNATURE'
        ? err(
            applicationError(
              'EVENT_SIGNATURE_INVALID',
              'The event signature is not valid',
            ),
          )
        : err(
            applicationError('EVENT_MALFORMED', 'The event body is malformed'),
          );
    }

    const { transaction: event } = verified.value;
    if (!event) return ok(ignored('UNSUPPORTED_EVENT'));

    const status = toFinalProviderStatus(event.status);
    if (status === 'PENDING') return ok(ignored('NOT_FINAL'));

    // By reference: the event can arrive before we stored the provider's transaction id.
    const local = await this.transactions.findByReference(event.reference);
    if (!local) return ok(ignored('UNKNOWN_REFERENCE'));
    if (local.amounts.total.cents !== event.amountCents) {
      return ok(ignored('AMOUNT_MISMATCH'));
    }

    if (!local.providerTransactionId) {
      await this.transactions.attachProviderTransaction(local.id, event.id);
    }
    const settled = await settleFromProvider(this.transactions, local.id, {
      status,
      message: null,
    });
    return ok({ result: 'SETTLED', status: settled.transaction.status });
  }
}
