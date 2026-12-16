import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { CUSTOMER_REPOSITORY } from '../../../application/ports/customer.repository';
import { PAYMENT_GATEWAY } from '../../../application/ports/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../../application/ports/product.repository';
import { REFERENCE_GENERATOR } from '../../../application/ports/reference-generator';
import { TRANSACTION_REPOSITORY } from '../../../application/ports/transaction.repository';
import { PRICING_CONFIG } from '../../../application/shared/pricing-config';
import { PAYMENT_EVENT_VERIFIER } from '../../../application/ports/payment-event-verifier';
import { PAYMENT_SETTINGS } from '../../../application/use-cases/pay-transaction.use-case';
import { err, ok } from '../../../domain/shared/result';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  FakePaymentGateway,
  providerTx,
} from '../../../test-support/fake-payment.gateway';
import {
  InMemoryProductRepository,
  makeProduct,
  PRODUCT_ID,
} from '../../../test-support/product.fixtures';
import {
  FixedReferenceGenerator,
  InMemoryCustomerRepository,
  InMemoryTransactionRepository,
  PRICING,
} from '../../../test-support/transaction.fixtures';
import { FakeEventVerifier } from '../../../test-support/fake-event.verifier';
import { configureApp } from '../configure-app';
import { TransactionsModule } from './transactions.module';

type Body = Record<string, unknown>;
const bodyOf = (res: { body: unknown }) => res.body as Body;

const payBody = (overrides: Body = {}) => ({
  cardToken: 'tok_card',
  acceptanceToken: 'acc-token',
  personalDataAuthToken: 'per-token',
  installments: 1,
  ...overrides,
});

describe('POST /transactions/:id/pay (HTTP)', () => {
  let app: INestApplication;
  let gateway: FakePaymentGateway;
  let products: InMemoryProductRepository;
  let transactions: InMemoryTransactionRepository;
  const server = () => app.getHttpServer() as Server;

  async function openTransaction(quantity = 2): Promise<string> {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({
        productId: PRODUCT_ID,
        quantity,
        customer: {
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          phone: '3001234567',
        },
        delivery: {
          address: 'Calle 1 # 2-3',
          city: 'Bogota',
          region: 'Cundinamarca',
        },
      })
      .expect(201);
    return bodyOf(res).id as string;
  }

  beforeEach(async () => {
    gateway = new FakePaymentGateway();
    products = new InMemoryProductRepository([makeProduct({ stock: 5 })]);
    transactions = new InMemoryTransactionRepository(products);
    const moduleRef = await Test.createTestingModule({
      imports: [TransactionsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(products)
      .overrideProvider(CUSTOMER_REPOSITORY)
      .useValue(new InMemoryCustomerRepository())
      .overrideProvider(TRANSACTION_REPOSITORY)
      .useValue(transactions)
      .overrideProvider(REFERENCE_GENERATOR)
      .useValue(new FixedReferenceGenerator())
      .overrideProvider(PRICING_CONFIG)
      .useValue(PRICING)
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .overrideProvider(PAYMENT_SETTINGS)
      .useValue({ poll: { attempts: 2, intervalMs: 0 }, claimTtlMs: 60000 })
      .overrideProvider(PAYMENT_EVENT_VERIFIER)
      .useValue(new FakeEventVerifier())
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, []);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 200 with APPROVED, the delivery id, and stock is decremented', async () => {
    const id = await openTransaction(2);
    gateway.getResults.push(ok(providerTx('APPROVED')));

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(200);

    expect(res.body).toMatchObject({
      id,
      status: 'APPROVED',
      reference: 'REF-TEST-0001',
    });
    expect(bodyOf(res).deliveryId).toEqual(expect.any(String));
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it('returns 200 with DECLINED and no delivery', async () => {
    const id = await openTransaction();
    gateway.getResults.push(ok(providerTx('DECLINED')));

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(200);

    expect(res.body).toMatchObject({ status: 'DECLINED', deliveryId: null });
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(5);
  });

  it('is idempotent: paying twice returns the same result and charges once', async () => {
    const id = await openTransaction(2);
    gateway.getResults.push(ok(providerTx('APPROVED')));
    const first = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody());

    const second = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody());

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(gateway.charges).toHaveLength(1);
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it('returns 202 PENDING when the provider has not settled yet', async () => {
    const id = await openTransaction();
    gateway.getResults.push(
      ok(providerTx('PENDING')),
      ok(providerTx('PENDING')),
    );

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(202);

    expect(res.body).toMatchObject({ id, status: 'PENDING', deliveryId: null });
  });

  it('returns 422 PAYMENT_REJECTED with the provider message', async () => {
    const id = await openTransaction();
    gateway.chargeResult = err({
      kind: 'VALIDATION',
      message: 'rejected',
      messages: ['La firma es inválida'],
    });

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(422);

    expect(res.body).toMatchObject({
      code: 'PAYMENT_REJECTED',
      message: 'La firma es inválida',
    });
  });

  it('returns 502 when the provider is unavailable', async () => {
    const id = await openTransaction();
    gateway.chargeResult = err({
      kind: 'UNAVAILABLE',
      message: 'down',
      messages: [],
    });

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(502);

    expect(bodyOf(res).code).toBe('PAYMENT_PROVIDER_UNAVAILABLE');
  });

  it('returns 409 STOCK_INSUFFICIENT without charging when stock ran out meanwhile', async () => {
    const id = await openTransaction(2);
    products.setStock(PRODUCT_ID, 1);

    const res = await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(payBody())
      .expect(409);

    expect(bodyOf(res).code).toBe('STOCK_INSUFFICIENT');
    expect(gateway.charges).toHaveLength(0);
  });

  it('returns 404 for an unknown transaction and 400 for a malformed id', async () => {
    await request(server())
      .post('/api/v1/transactions/11111111-1111-4111-8111-111111111111/pay')
      .send(payBody())
      .expect(404);
    await request(server())
      .post('/api/v1/transactions/nope/pay')
      .send(payBody())
      .expect(400);
  });

  it.each([
    ['missing card token', { cardToken: undefined }],
    ['empty acceptance token', { acceptanceToken: '' }],
    ['missing personal data token', { personalDataAuthToken: undefined }],
    ['installments out of range', { installments: 99 }],
    ['unknown field', { amount: 1 }],
    ['oversized card token', { cardToken: 'x'.repeat(513) }],
    ['oversized acceptance token', { acceptanceToken: 'x'.repeat(513) }],
    [
      'oversized personal data token',
      { personalDataAuthToken: 'x'.repeat(513) },
    ],
  ])(
    'returns 422 for %s without calling the provider',
    async (_name, patch) => {
      const id = await openTransaction();

      await request(server())
        .post(`/api/v1/transactions/${id}/pay`)
        .send(payBody(patch))
        .expect(422);

      expect(gateway.charges).toHaveLength(0);
    },
  );

  it('defaults installments to 1', async () => {
    const id = await openTransaction();
    gateway.getResults.push(ok(providerTx('APPROVED')));
    const withoutInstallments: Body = payBody();
    delete withoutInstallments.installments;

    await request(server())
      .post(`/api/v1/transactions/${id}/pay`)
      .send(withoutInstallments)
      .expect(200);

    expect(gateway.charges[0].installments).toBe(1);
    expect(transactions.transactions).toHaveLength(1);
  });
});
