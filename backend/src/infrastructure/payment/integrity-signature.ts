import { createHash } from 'crypto';

export interface SignatureInput {
  reference: string;
  amountInCents: number;
  currency: string;
  secret: string;
}

/** sha256(reference + amount_in_cents + currency + integrity_secret), hex. Order matters. */
export function signIntegrity({
  reference,
  amountInCents,
  currency,
  secret,
}: SignatureInput): string {
  return createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${secret}`)
    .digest('hex');
}
