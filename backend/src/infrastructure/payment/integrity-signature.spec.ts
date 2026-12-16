import { signIntegrity } from './integrity-signature';

describe('signIntegrity', () => {
  it('matches the documented reference vector', () => {
    expect(
      signIntegrity({
        reference: 'sk8-438k4-xmxm392-sn2m',
        amountInCents: 2490000,
        currency: 'COP',
        secret: 'prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6',
      }),
    ).toBe('37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5');
  });

  it('changes when any signed field changes', () => {
    const base = {
      reference: 'R1',
      amountInCents: 1000,
      currency: 'COP',
      secret: 's',
    };
    const signature = signIntegrity(base);

    expect(signIntegrity({ ...base, reference: 'R2' })).not.toBe(signature);
    expect(signIntegrity({ ...base, amountInCents: 1001 })).not.toBe(signature);
    expect(signIntegrity({ ...base, secret: 'other' })).not.toBe(signature);
  });
});
