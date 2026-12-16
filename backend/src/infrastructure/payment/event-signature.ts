import { createHash, timingSafeEqual } from 'crypto';
import type {
  EventRejection,
  PaymentEventVerifier,
  PaymentEventTransaction,
  VerifiedPaymentEvent,
} from '../../application/ports/payment-event-verifier';
import { err, ok } from '../../domain/shared/result';
import type { Result } from '../../domain/shared/result';

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function valueAt(root: unknown, path: string): string | null {
  let current: unknown = root;
  for (const key of path.split('.')) {
    if (!isRecord(current)) return null;
    current = current[key];
  }
  return typeof current === 'string' || typeof current === 'number'
    ? String(current)
    : null;
}

/**
 * Checksum as documented by the provider: sha256 of the values of `signature.properties`
 * (read from `data`, in the order the event lists them) + `timestamp` + the events secret.
 * The property list is taken from the event itself because the provider may change it.
 * Returns null when the event does not have the shape needed to compute it.
 */
export function computeEventChecksum(
  body: unknown,
  secret: string,
): string | null {
  if (!isRecord(body) || !isRecord(body.signature)) return null;
  const { properties } = body.signature;
  if (
    !Array.isArray(properties) ||
    properties.length === 0 ||
    typeof body.timestamp !== 'number'
  ) {
    return null;
  }

  let concatenated = '';
  for (const property of properties) {
    if (typeof property !== 'string') return null;
    const value = valueAt(body.data, property);
    if (value === null) return null;
    concatenated += value;
  }

  return createHash('sha256')
    .update(concatenated + String(body.timestamp) + secret)
    .digest('hex')
    .toUpperCase();
}

function sameChecksum(a: string, b: string): boolean {
  const left = Buffer.from(a.toUpperCase());
  const right = Buffer.from(b.toUpperCase());
  return left.length === right.length && timingSafeEqual(left, right);
}

function readTransaction(data: unknown): PaymentEventTransaction | null {
  if (!isRecord(data) || !isRecord(data.transaction)) return null;
  const { id, reference, status, amount_in_cents: amount } = data.transaction;
  if (
    typeof id !== 'string' ||
    typeof reference !== 'string' ||
    typeof status !== 'string' ||
    typeof amount !== 'number' ||
    !Number.isInteger(amount)
  ) {
    return null;
  }
  return { id, reference, status, amountCents: amount };
}

export class ChecksumEventVerifier implements PaymentEventVerifier {
  constructor(private readonly secret: string) {}

  verify(
    body: unknown,
    checksumHeader: string | undefined,
  ): Result<VerifiedPaymentEvent, EventRejection> {
    if (!isRecord(body) || typeof body.event !== 'string') {
      return err('MALFORMED');
    }

    const expected = computeEventChecksum(body, this.secret);
    const claimed = isRecord(body.signature) ? body.signature.checksum : null;
    if (
      expected === null ||
      typeof claimed !== 'string' ||
      !sameChecksum(expected, claimed) ||
      // The header carries the same value; if it is sent it must agree.
      (checksumHeader !== undefined && !sameChecksum(expected, checksumHeader))
    ) {
      return err('INVALID_SIGNATURE');
    }

    if (body.event !== 'transaction.updated') {
      return ok({ event: body.event, transaction: null });
    }
    const transaction = readTransaction(body.data);
    return transaction
      ? ok({ event: body.event, transaction })
      : err('MALFORMED');
  }
}
