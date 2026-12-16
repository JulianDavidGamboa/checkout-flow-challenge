import { createHash } from 'crypto';
import { ChecksumEventVerifier, computeEventChecksum } from './event-signature';

// Inputs of the provider's worked example. Its published checksum (3476DDA5...) does not match its
// own inputs: an independent SHA-256 of the documented string gives the value below, so that is
// the one pinned here.
const DOC_SECRET = 'prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z';
const DOC_CHECKSUM =
  '5A18EC5E8FDB7DF463E9F94774CBA8F583BA21BD04A09CEFF2EA68A4BC0AEFBE';

type Json = Record<string, unknown>;

function event(overrides: Json = {}): Json {
  return {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: '1234-1610641025-49201',
        amount_in_cents: 4490000,
        reference: 'MZQ3X2DE2SMX',
        status: 'APPROVED',
      },
    },
    environment: 'prod',
    signature: {
      properties: [
        'transaction.id',
        'transaction.status',
        'transaction.amount_in_cents',
      ],
      checksum: DOC_CHECKSUM,
    },
    timestamp: 1530291411,
    sent_at: '2018-07-20T16:45:05.000Z',
    ...overrides,
  };
}

describe('computeEventChecksum', () => {
  it('hashes the documented concatenation', () => {
    expect(computeEventChecksum(event(), DOC_SECRET)).toBe(DOC_CHECKSUM);
  });

  it('concatenates property values in the order the event lists them, then timestamp, then secret', () => {
    const reordered = event({
      signature: {
        properties: ['transaction.status', 'transaction.id'],
        checksum: 'x',
      },
    });

    const expected = createHash('sha256')
      .update('APPROVED1234-1610641025-492011530291411' + DOC_SECRET)
      .digest('hex')
      .toUpperCase();

    expect(computeEventChecksum(reordered, DOC_SECRET)).toBe(expected);
  });

  it('returns null when a listed property is missing or null', () => {
    const missing = event({
      signature: { properties: ['transaction.nope'], checksum: 'x' },
    });

    expect(computeEventChecksum(missing, DOC_SECRET)).toBeNull();
  });

  it('returns null for a non-object body or a malformed signature block', () => {
    expect(computeEventChecksum(null, DOC_SECRET)).toBeNull();
    expect(computeEventChecksum('text', DOC_SECRET)).toBeNull();
    expect(
      computeEventChecksum(event({ signature: null }), DOC_SECRET),
    ).toBeNull();
    expect(
      computeEventChecksum(
        event({ signature: { properties: 'transaction.id', checksum: 'x' } }),
        DOC_SECRET,
      ),
    ).toBeNull();
    expect(
      computeEventChecksum(event({ timestamp: 'soon' }), DOC_SECRET),
    ).toBeNull();
  });
});

describe('ChecksumEventVerifier', () => {
  const verifier = new ChecksumEventVerifier(DOC_SECRET);

  it('accepts a correctly signed transaction.updated event', () => {
    expect(verifier.verify(event(), undefined)).toEqual({
      ok: true,
      value: {
        event: 'transaction.updated',
        transaction: {
          id: '1234-1610641025-49201',
          reference: 'MZQ3X2DE2SMX',
          status: 'APPROVED',
          amountCents: 4490000,
        },
      },
    });
  });

  it('accepts the checksum header when it matches, whatever its case', () => {
    expect(verifier.verify(event(), DOC_CHECKSUM.toLowerCase()).ok).toBe(true);
  });

  it('rejects a header that disagrees with the body checksum', () => {
    expect(verifier.verify(event(), 'A'.repeat(64))).toEqual({
      ok: false,
      error: 'INVALID_SIGNATURE',
    });
  });

  it.each([
    ['a changed status', { status: 'DECLINED' }],
    ['a changed amount', { amount_in_cents: 1 }],
    ['a changed id', { id: 'other' }],
  ])('rejects %s', (_name, patch) => {
    const tampered = event();
    const data = tampered.data as { transaction: Json };
    data.transaction = { ...data.transaction, ...patch };

    expect(verifier.verify(tampered, undefined)).toEqual({
      ok: false,
      error: 'INVALID_SIGNATURE',
    });
  });

  it('rejects a different secret and a changed timestamp', () => {
    expect(
      new ChecksumEventVerifier('other').verify(event(), undefined).ok,
    ).toBe(false);
    expect(
      verifier.verify(event({ timestamp: 1530291412 }), undefined).ok,
    ).toBe(false);
  });

  it('rejects a missing or non-string checksum', () => {
    const noChecksum = event({
      signature: { properties: ['transaction.id'] },
    });

    expect(verifier.verify(noChecksum, undefined)).toEqual({
      ok: false,
      error: 'INVALID_SIGNATURE',
    });
  });

  it.each([null, undefined, 'x', 42, []])(
    'reports MALFORMED for body %p',
    (body) => {
      expect(verifier.verify(body, undefined)).toEqual({
        ok: false,
        error: 'MALFORMED',
      });
    },
  );

  it('reports MALFORMED for an event without a name', () => {
    expect(verifier.verify(event({ event: undefined }), undefined)).toEqual({
      ok: false,
      error: 'MALFORMED',
    });
  });

  it('verifies other event types too and reports them without a transaction', () => {
    const other = event({ event: 'nequi_token.updated' });

    expect(verifier.verify(other, undefined)).toEqual({
      ok: true,
      value: { event: 'nequi_token.updated', transaction: null },
    });
  });

  it('refuses a validly signed transaction event whose payload is unusable', () => {
    const body = event({
      data: {
        transaction: {
          id: 'tx-1',
          status: 'APPROVED',
          amount_in_cents: 'lots',
        },
      },
      signature: {
        properties: [
          'transaction.id',
          'transaction.status',
          'transaction.amount_in_cents',
        ],
        checksum: 'x',
      },
    });
    const checksum = computeEventChecksum(body, DOC_SECRET);
    (body.signature as Json).checksum = checksum;

    expect(verifier.verify(body, undefined)).toEqual({
      ok: false,
      error: 'MALFORMED',
    });
  });
});
