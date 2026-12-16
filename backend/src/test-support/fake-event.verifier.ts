import { ok } from '../domain/shared/result';
import type { Result } from '../domain/shared/result';
import type {
  EventRejection,
  PaymentEventVerifier,
  VerifiedPaymentEvent,
} from '../application/ports/payment-event-verifier';

/** Returns whatever the test queued in `next`; records what it was asked to verify. */
export class FakeEventVerifier implements PaymentEventVerifier {
  next: Result<VerifiedPaymentEvent, EventRejection> = ok({
    event: 'transaction.updated',
    transaction: null,
  });
  readonly calls: { body: unknown; checksumHeader: string | undefined }[] = [];

  verify(
    body: unknown,
    checksumHeader: string | undefined,
  ): Result<VerifiedPaymentEvent, EventRejection> {
    this.calls.push({ body, checksumHeader });
    return this.next;
  }
}
