import { err } from '../../domain/shared/result';
import {
  ACCEPTANCE,
  FakePaymentGateway,
} from '../../test-support/fake-payment.gateway';
import { GetAcceptanceTokensUseCase } from './get-acceptance-tokens.use-case';

describe('GetAcceptanceTokensUseCase', () => {
  it('returns the provider acceptance tokens', async () => {
    const result = await new GetAcceptanceTokensUseCase(
      new FakePaymentGateway(),
    ).execute();

    expect(result).toEqual({ ok: true, value: ACCEPTANCE });
  });

  it.each(['UNAVAILABLE', 'AUTH', 'NOT_FOUND'] as const)(
    'maps a %s gateway failure to PAYMENT_PROVIDER_UNAVAILABLE',
    async (kind) => {
      const gateway = new FakePaymentGateway();
      gateway.acceptanceResult = err({ kind, message: 'x', messages: [] });

      const result = await new GetAcceptanceTokensUseCase(gateway).execute();

      expect(result).toMatchObject({
        ok: false,
        error: { code: 'PAYMENT_PROVIDER_UNAVAILABLE' },
      });
    },
  );
});
