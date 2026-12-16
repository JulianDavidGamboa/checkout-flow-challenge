import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { PAYMENT_GATEWAY } from '../../../application/ports/payment-gateway';
import { err } from '../../../domain/shared/result';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { FakePaymentGateway } from '../../../test-support/fake-payment.gateway';
import { configureApp } from '../configure-app';
import { PaymentsModule } from './payments.module';

describe('PaymentsController (HTTP)', () => {
  let app: INestApplication;
  let gateway: FakePaymentGateway;
  const server = () => app.getHttpServer() as Server;

  beforeEach(async () => {
    gateway = new FakePaymentGateway();
    const moduleRef = await Test.createTestingModule({
      imports: [PaymentsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, []);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /payments/acceptance returns both tokens with their document links', async () => {
    const res = await request(server())
      .get('/api/v1/payments/acceptance')
      .expect(200);

    expect(res.body).toEqual({
      acceptanceToken: {
        token: 'acc-token',
        permalink: 'https://terms.test/policy.pdf',
      },
      personalDataAuth: {
        token: 'per-token',
        permalink: 'https://terms.test/data.pdf',
      },
    });
  });

  it('GET /payments/acceptance returns 502 when the provider is unavailable', async () => {
    gateway.acceptanceResult = err({
      kind: 'UNAVAILABLE',
      message: 'down',
      messages: [],
    });

    const res = await request(server())
      .get('/api/v1/payments/acceptance')
      .expect(502);

    expect((res.body as { code: string }).code).toBe(
      'PAYMENT_PROVIDER_UNAVAILABLE',
    );
  });
});
