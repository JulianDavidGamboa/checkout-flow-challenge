import type {
  AcceptanceTokens,
  ChargeRequest,
  GatewayError,
  PaymentGateway,
  ProviderTransaction,
} from '../application/ports/payment-gateway';
import { err, ok } from '../domain/shared/result';
import type { AsyncResult, Result } from '../domain/shared/result';

export const ACCEPTANCE: AcceptanceTokens = {
  acceptanceToken: {
    token: 'acc-token',
    permalink: 'https://terms.test/policy.pdf',
  },
  personalDataAuth: {
    token: 'per-token',
    permalink: 'https://terms.test/data.pdf',
  },
};

export const providerTx = (
  status: ProviderTransaction['status'],
  id = 'prov-1',
): ProviderTransaction => ({ id, status, statusMessage: null });

/** Scripted gateway: each call consumes the next queued result for that method. */
export class FakePaymentGateway implements PaymentGateway {
  acceptanceResult: Result<AcceptanceTokens, GatewayError> = ok(ACCEPTANCE);
  chargeResult: Result<ProviderTransaction, GatewayError> = ok(
    providerTx('PENDING'),
  );
  readonly getResults: Result<ProviderTransaction, GatewayError>[] = [];
  readonly charges: ChargeRequest[] = [];
  getCalls = 0;
  /** When set, charge() waits for it: lets tests interleave concurrent payments. */
  chargeGate: Promise<void> | null = null;

  getAcceptanceTokens(): AsyncResult<AcceptanceTokens, GatewayError> {
    return Promise.resolve(this.acceptanceResult);
  }

  charge(
    request: ChargeRequest,
  ): AsyncResult<ProviderTransaction, GatewayError> {
    this.charges.push(request);
    return Promise.resolve(this.chargeResult);
  }

  getTransaction(): AsyncResult<ProviderTransaction, GatewayError> {
    this.getCalls += 1;
    const next =
      this.getResults.shift() ??
      err<GatewayError>({
        kind: 'UNAVAILABLE',
        message: 'no scripted result',
        messages: [],
      });
    return Promise.resolve(next);
  }
}
