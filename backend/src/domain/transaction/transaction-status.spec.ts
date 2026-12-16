import {
  isTerminal,
  transitionStatus,
  TRANSACTION_STATUSES,
} from './transaction-status';

describe('transaction status machine', () => {
  it.each(['APPROVED', 'DECLINED', 'ERROR'] as const)(
    'allows PENDING -> %s',
    (next) => {
      expect(transitionStatus('PENDING', next)).toEqual({
        ok: true,
        value: next,
      });
    },
  );

  it.each(['APPROVED', 'DECLINED', 'ERROR'] as const)(
    'treats %s as terminal and immutable',
    (terminal) => {
      expect(isTerminal(terminal)).toBe(true);
      for (const next of TRANSACTION_STATUSES) {
        expect(transitionStatus(terminal, next)).toMatchObject({
          ok: false,
          error: { code: 'INVALID_TRANSITION' },
        });
      }
    },
  );

  it('PENDING is not terminal and cannot stay PENDING', () => {
    expect(isTerminal('PENDING')).toBe(false);
    expect(transitionStatus('PENDING', 'PENDING')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TRANSITION' },
    });
  });
});
