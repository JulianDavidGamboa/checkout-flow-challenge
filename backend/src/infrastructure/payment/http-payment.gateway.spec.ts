import { Money } from '../../domain/money/money';
import type { ChargeRequest } from '../../application/ports/payment-gateway';
import { HttpPaymentGateway } from './http-payment.gateway';
import type { PaymentGatewayConfig } from './http-payment.gateway';

const config: PaymentGatewayConfig = {
  baseUrl: 'https://provider.test/v1',
  publicKey: 'pub_key',
  privateKey: 'prv_key',
  integritySecret: 'integrity_secret',
  timeoutMs: 1000,
  getRetries: 2,
};

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const amount = (() => {
  const m = Money.fromCents(11100000);
  if (!m.ok) throw new Error('fixture');
  return m.value;
})();

const chargeRequest: ChargeRequest = {
  reference: 'TXN-ABC',
  amount,
  currency: 'COP',
  customerEmail: 'ada@example.com',
  cardToken: 'tok_card_123',
  installments: 1,
  acceptanceToken: 'acc-token',
  personalDataAuthToken: 'per-token',
};

function makeGateway(
  fetchFn: jest.Mock,
  sleep = jest.fn().mockResolvedValue(undefined),
) {
  return {
    gateway: new HttpPaymentGateway(config, fetchFn, sleep),
    sleep,
  };
}

const callOf = (fetchFn: jest.Mock, index = 0) => {
  const [url, init] = fetchFn.mock.calls[index] as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return {
    url,
    init,
    body: init.body
      ? (JSON.parse(init.body as string) as Record<string, unknown>)
      : undefined,
  };
};

describe('HttpPaymentGateway', () => {
  describe('getAcceptanceTokens', () => {
    it('reads both pre-signed tokens using the public key header', async () => {
      const fetchFn = jest.fn().mockResolvedValue(
        json(200, {
          data: {
            presigned_acceptance: {
              acceptance_token: 'a1',
              permalink: 'https://t/a.pdf',
              type: 'END_USER_POLICY',
            },
            presigned_personal_data_auth: {
              acceptance_token: 'p1',
              permalink: 'https://t/p.pdf',
              type: 'PERSONAL_DATA_AUTH',
            },
          },
        }),
      );

      const result = await makeGateway(fetchFn).gateway.getAcceptanceTokens();

      expect(result).toEqual({
        ok: true,
        value: {
          acceptanceToken: { token: 'a1', permalink: 'https://t/a.pdf' },
          personalDataAuth: { token: 'p1', permalink: 'https://t/p.pdf' },
        },
      });
      const { url, init } = callOf(fetchFn);
      expect(url).toBe('https://provider.test/v1/merchants/info');
      expect(init.method).toBe('GET');
      expect(init.headers['x-merchant-public-key']).toBe('pub_key');
    });

    it('treats a malformed success body as UNAVAILABLE', async () => {
      const fetchFn = jest.fn().mockResolvedValue(json(200, { data: {} }));

      const result = await makeGateway(fetchFn).gateway.getAcceptanceTokens();

      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
    });
  });

  describe('charge', () => {
    it('posts a signed CARD transaction with the private key', async () => {
      const fetchFn = jest.fn().mockResolvedValue(
        json(201, {
          data: { id: '15113-1-1', status: 'PENDING', status_message: null },
        }),
      );

      const result = await makeGateway(fetchFn).gateway.charge(chargeRequest);

      expect(result).toEqual({
        ok: true,
        value: { id: '15113-1-1', status: 'PENDING', statusMessage: null },
      });
      const { url, init, body } = callOf(fetchFn);
      expect(url).toBe('https://provider.test/v1/transactions');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer prv_key');
      expect(body).toEqual({
        acceptance_token: 'acc-token',
        accept_personal_auth: 'per-token',
        amount_in_cents: 11100000,
        currency: 'COP',
        customer_email: 'ada@example.com',
        reference: 'TXN-ABC',
        signature: expect.stringMatching(/^[0-9a-f]{64}$/) as string,
        payment_method: {
          type: 'CARD',
          token: 'tok_card_123',
          installments: 1,
        },
      });
    });

    it('never retries a charge, even on a 5xx or a network failure', async () => {
      const serverError = jest.fn().mockResolvedValue(json(503, {}));
      const network = jest.fn().mockRejectedValue(new Error('socket hang up'));

      const first =
        await makeGateway(serverError).gateway.charge(chargeRequest);
      const second = await makeGateway(network).gateway.charge(chargeRequest);

      expect(serverError).toHaveBeenCalledTimes(1);
      expect(network).toHaveBeenCalledTimes(1);
      expect(first).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
      expect(second).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
    });

    it('maps provider validation errors to VALIDATION with flattened messages', async () => {
      const fetchFn = jest.fn().mockResolvedValue(
        json(422, {
          error: {
            type: 'INPUT_VALIDATION_ERROR',
            messages: {
              reference: ['La referencia ya ha sido usada'],
              payment_method: { messages: { token: ['Formato inválido'] } },
            },
          },
        }),
      );

      const result = await makeGateway(fetchFn).gateway.charge(chargeRequest);

      expect(result).toMatchObject({
        ok: false,
        error: {
          kind: 'VALIDATION',
          messages: ['La referencia ya ha sido usada', 'Formato inválido'],
        },
      });
    });

    it('maps 401 to AUTH without leaking the key into the error', async () => {
      const fetchFn = jest.fn().mockResolvedValue(
        json(401, {
          error: {
            type: 'INVALID_ACCESS_TOKEN',
            reason: 'key mismatch prv_key',
          },
        }),
      );

      const result = await makeGateway(fetchFn).gateway.charge(chargeRequest);

      expect(result).toMatchObject({ ok: false, error: { kind: 'AUTH' } });
      expect(JSON.stringify(result)).not.toContain('prv_key');
    });

    it('aborts and reports UNAVAILABLE when the provider times out', async () => {
      const abort = Object.assign(new Error('The operation was aborted'), {
        name: 'TimeoutError',
      });
      const fetchFn = jest.fn().mockRejectedValue(abort);

      const result = await makeGateway(fetchFn).gateway.charge(chargeRequest);

      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
    });
  });

  describe('getTransaction', () => {
    it.each([
      ['APPROVED', 'APPROVED'],
      ['DECLINED', 'DECLINED'],
      ['ERROR', 'ERROR'],
      ['PENDING', 'PENDING'],
      ['VOIDED', 'ERROR'],
      ['SOMETHING_NEW', 'ERROR'],
    ])('maps provider status %s to %s', async (provider, expected) => {
      const fetchFn = jest.fn().mockResolvedValue(
        json(200, {
          data: { id: 'p-1', status: provider, status_message: 'msg' },
        }),
      );

      const result = await makeGateway(fetchFn).gateway.getTransaction('p-1');

      expect(result).toEqual({
        ok: true,
        value: { id: 'p-1', status: expected, statusMessage: 'msg' },
      });
      const { url, init } = callOf(fetchFn);
      expect(url).toBe('https://provider.test/v1/transactions/p-1');
      expect(init.headers.Authorization).toBe('Bearer prv_key');
    });

    it('url-encodes the provider id', async () => {
      const fetchFn = jest
        .fn()
        .mockResolvedValue(
          json(200, { data: { id: 'a/b', status: 'APPROVED' } }),
        );

      await makeGateway(fetchFn).gateway.getTransaction('a/b');

      expect(callOf(fetchFn).url).toBe(
        'https://provider.test/v1/transactions/a%2Fb',
      );
    });

    it('maps 404 to NOT_FOUND', async () => {
      const fetchFn = jest
        .fn()
        .mockResolvedValue(json(404, { error: { type: 'NOT_FOUND_ERROR' } }));

      expect(
        await makeGateway(fetchFn).gateway.getTransaction('x'),
      ).toMatchObject({
        ok: false,
        error: { kind: 'NOT_FOUND' },
      });
    });

    it('retries idempotent reads on 5xx and recovers', async () => {
      const fetchFn = jest
        .fn()
        .mockResolvedValueOnce(json(502, {}))
        .mockRejectedValueOnce(new Error('reset'))
        .mockResolvedValueOnce(
          json(200, { data: { id: 'p-1', status: 'APPROVED' } }),
        );
      const { gateway, sleep } = makeGateway(fetchFn);

      const result = await gateway.getTransaction('p-1');

      expect(result).toMatchObject({ ok: true, value: { status: 'APPROVED' } });
      expect(fetchFn).toHaveBeenCalledTimes(3);
      expect(sleep).toHaveBeenCalledTimes(2);
    });

    it('gives up after the configured retries', async () => {
      const fetchFn = jest.fn().mockResolvedValue(json(500, {}));

      const result = await makeGateway(fetchFn).gateway.getTransaction('p-1');

      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
      expect(fetchFn).toHaveBeenCalledTimes(3);
    });

    it('does not retry a definitive client error', async () => {
      const fetchFn = jest
        .fn()
        .mockResolvedValue(
          json(401, { error: { type: 'INVALID_ACCESS_TOKEN' } }),
        );

      await makeGateway(fetchFn).gateway.getTransaction('p-1');

      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it('treats a non-JSON body as UNAVAILABLE', async () => {
      const fetchFn = jest
        .fn()
        .mockResolvedValue(new Response('<html>oops</html>', { status: 200 }));

      const result = await makeGateway(fetchFn).gateway.getTransaction('p-1');

      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'UNAVAILABLE' },
      });
    });
  });
});
