import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { PAYMENT_GATEWAY } from '../../application/ports/payment-gateway';
import { FakePaymentGateway } from '../../test-support/fake-payment.gateway';
import { configureApp } from './configure-app';
import { RATE_LIMITS } from './rate-limits';

const PAY_URL = '/api/v1/transactions/11111111-1111-4111-8111-111111111111/pay';

async function bootApp(trustProxyHops?: number): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PAYMENT_GATEWAY)
    .useValue(new FakePaymentGateway())
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app, [], { trustProxyHops });
  await app.init();
  return app;
}

/** Fires `count` pay requests with an invalid body: cheap, never reaches the database. */
async function hammerPay(
  app: INestApplication,
  count: number,
  ip?: string,
): Promise<number[]> {
  const statuses: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const req = request(app.getHttpServer() as Server).post(PAY_URL);
    if (ip) req.set('X-Forwarded-For', ip);
    statuses.push((await req.send({})).status);
  }
  return statuses;
}

describe('rate limits', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
  });

  it('limits the pay endpoint far below the global limit', async () => {
    app = await bootApp();
    const limit = RATE_LIMITS.pay.default.limit;

    const statuses = await hammerPay(app, limit + 1);

    expect(statuses.slice(0, limit).every((s) => s === 422)).toBe(true);
    expect(statuses[limit]).toBe(429);
  });

  it('does not let an exhausted pay limit block other routes', async () => {
    app = await bootApp();
    await hammerPay(app, RATE_LIMITS.pay.default.limit + 1);

    await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .expect(200);
  });

  it('limits the acceptance endpoint, which spends provider calls', async () => {
    app = await bootApp();
    const limit = RATE_LIMITS.acceptance.default.limit;
    const server = app.getHttpServer() as Server;
    const statuses: number[] = [];

    for (let i = 0; i < limit + 1; i += 1) {
      statuses.push(
        (await request(server).get('/api/v1/payments/acceptance')).status,
      );
    }

    expect(statuses.slice(0, limit).every((s) => s === 200)).toBe(true);
    expect(statuses[limit]).toBe(429);
  });

  it('limits transaction creation', async () => {
    app = await bootApp();
    const limit = RATE_LIMITS.createTransaction.default.limit;
    const server = app.getHttpServer() as Server;
    const statuses: number[] = [];

    for (let i = 0; i < limit + 1; i += 1) {
      statuses.push(
        (await request(server).post('/api/v1/transactions').send({})).status,
      );
    }

    expect(statuses[limit]).toBe(429);
  });

  describe('behind a proxy', () => {
    it('ignores X-Forwarded-For by default, so spoofing it cannot dodge the limit', async () => {
      app = await bootApp();
      const limit = RATE_LIMITS.pay.default.limit;
      await hammerPay(app, limit, '203.0.113.1');

      const [status] = await hammerPay(app, 1, '203.0.113.2');

      expect(status).toBe(429);
    });

    it('counts each client separately when the proxy hop is trusted', async () => {
      app = await bootApp(1);
      const limit = RATE_LIMITS.pay.default.limit;
      const exhausted = await hammerPay(app, limit + 1, '203.0.113.1');

      const [otherClient] = await hammerPay(app, 1, '203.0.113.2');

      expect(exhausted[limit]).toBe(429);
      expect(otherClient).toBe(422);
    });
  });
});
