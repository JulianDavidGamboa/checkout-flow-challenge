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
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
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
import { FakePaymentGateway } from '../../../test-support/fake-payment.gateway';
import { FakeEventVerifier } from '../../../test-support/fake-event.verifier';
import { configureApp } from '../configure-app';
import { TransactionsModule } from './transactions.module';

const bodyOf = (res: { body: unknown }) => res.body as Record<string, string>;

const validBody = () => ({
  productId: PRODUCT_ID,
  quantity: 2,
  customer: {
    fullName: ' Ada Lovelace ',
    email: 'ADA@Example.com',
    phone: '3001234567',
  },
  delivery: {
    address: 'Calle 1 # 2-3',
    city: 'Bogota',
    region: 'Cundinamarca',
  },
});

describe('Transactions & customers (HTTP)', () => {
  let app: INestApplication;
  let customers: InMemoryCustomerRepository;
  let transactions: InMemoryTransactionRepository;
  const server = () => app.getHttpServer() as Server;

  beforeEach(async () => {
    customers = new InMemoryCustomerRepository();
    transactions = new InMemoryTransactionRepository();
    const moduleRef = await Test.createTestingModule({
      imports: [TransactionsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(new InMemoryProductRepository([makeProduct({ stock: 3 })]))
      .overrideProvider(CUSTOMER_REPOSITORY)
      .useValue(customers)
      .overrideProvider(TRANSACTION_REPOSITORY)
      .useValue(transactions)
      .overrideProvider(REFERENCE_GENERATOR)
      .useValue(new FixedReferenceGenerator())
      .overrideProvider(PRICING_CONFIG)
      .useValue(PRICING)
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(new FakePaymentGateway())
      .overrideProvider(PAYMENT_SETTINGS)
      .useValue({ poll: { attempts: 1, intervalMs: 0 }, claimTtlMs: 60000 })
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

  it('POST /transactions creates a PENDING transaction with server-side amounts', async () => {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send(validBody())
      .expect(201);

    expect(res.body).toMatchObject({
      reference: 'REF-TEST-0001',
      status: 'PENDING',
      productId: PRODUCT_ID,
      quantity: 2,
      currency: 'COP',
      amounts: {
        productCents: 37980000,
        baseFeeCents: 300000,
        deliveryFeeCents: 800000,
        totalCents: 39080000,
      },
    });
    expect(bodyOf(res).id).toEqual(expect.any(String));
    expect(customers.customers[0]).toMatchObject({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
    });
  });

  it('ignores client-sent amounts by rejecting unknown fields', async () => {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({ ...validBody(), totalCents: 1 })
      .expect(422);

    expect(bodyOf(res).message).toBeDefined();
    expect(transactions.transactions).toHaveLength(0);
  });

  it.each([
    [
      'bad email',
      { customer: { fullName: 'Ada', email: 'nope', phone: '3001234567' } },
    ],
    [
      'bad phone',
      { customer: { fullName: 'Ada', email: 'a@b.co', phone: '12345' } },
    ],
    ['zero quantity', { quantity: 0 }],
    ['decimal quantity', { quantity: 1.5 }],
    ['bad product id', { productId: 'abc' }],
    [
      'short address',
      { delivery: { address: 'x', city: 'Bogota', region: 'C' } },
    ],
  ])('POST /transactions rejects %s with 422', async (_name, patch) => {
    await request(server())
      .post('/api/v1/transactions')
      .send({ ...validBody(), ...patch })
      .expect(422);
  });

  it('POST /transactions returns 409 STOCK_INSUFFICIENT when stock is not enough', async () => {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({ ...validBody(), quantity: 4 })
      .expect(409);

    expect(bodyOf(res).code).toBe('STOCK_INSUFFICIENT');
    expect(transactions.transactions).toHaveLength(0);
  });

  it('POST /transactions returns 422 QUANTITY_LIMIT_EXCEEDED above the per-order maximum', async () => {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({ ...validBody(), quantity: 6 })
      .expect(422);

    expect(bodyOf(res).code).toBe('QUANTITY_LIMIT_EXCEEDED');
  });

  it('POST /transactions returns 404 for an unknown product', async () => {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({
        ...validBody(),
        productId: '11111111-1111-4111-8111-111111111111',
      })
      .expect(404);

    expect(bodyOf(res).code).toBe('PRODUCT_NOT_FOUND');
  });

  it('GET /transactions/:id returns the stored transaction', async () => {
    const created = await request(server())
      .post('/api/v1/transactions')
      .send(validBody());

    const res = await request(server())
      .get(`/api/v1/transactions/${bodyOf(created).id}`)
      .expect(200);

    expect(res.body).toMatchObject({
      id: bodyOf(created).id,
      status: 'PENDING',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/ada@example|Calle 1/);
  });

  it('GET /transactions/:id returns 404 and 400', async () => {
    await request(server())
      .get('/api/v1/transactions/11111111-1111-4111-8111-111111111111')
      .expect(404);
    await request(server()).get('/api/v1/transactions/nope').expect(400);
  });

  it('POST /customers returns 201 for a new customer and 200 when it already exists', async () => {
    const body = {
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '3001234567',
    };

    const first = await request(server())
      .post('/api/v1/customers')
      .send(body)
      .expect(201);
    const second = await request(server())
      .post('/api/v1/customers')
      .send({ ...body, fullName: 'Ada L.' })
      .expect(200);

    expect(first.body).toMatchObject({ email: 'ada@example.com' });
    expect(bodyOf(second).id).toBe(bodyOf(first).id);
    expect(bodyOf(second).fullName).toBe('Ada L.');
  });
});
