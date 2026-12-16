import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { CUSTOMER_REPOSITORY } from '../../../application/ports/customer.repository';
import { PAYMENT_EVENT_VERIFIER } from '../../../application/ports/payment-event-verifier';
import { PAYMENT_GATEWAY } from '../../../application/ports/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../../application/ports/product.repository';
import { REFERENCE_GENERATOR } from '../../../application/ports/reference-generator';
import { TRANSACTION_REPOSITORY } from '../../../application/ports/transaction.repository';
import { PRICING_CONFIG } from '../../../application/shared/pricing-config';
import { PAYMENT_SETTINGS } from '../../../application/use-cases/pay-transaction.use-case';
import {
  ChecksumEventVerifier,
  computeEventChecksum,
} from '../../../infrastructure/payment/event-signature';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { FakePaymentGateway } from '../../../test-support/fake-payment.gateway';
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
import { configureApp } from '../configure-app';
import { TransactionsModule } from '../transactions/transactions.module';

const SECRET = 'events_test_secret';
type Json = Record<string, unknown>;
const bodyOf = (res: { body: unknown }) => res.body as Json;

function signedEvent(
  transaction: {
    id: string;
    reference: string;
    status: string;
    amount: number;
  },
  eventName = 'transaction.updated',
): Json {
  const body: Json = {
    event: eventName,
    data: {
      transaction: {
        id: transaction.id,
        reference: transaction.reference,
        status: transaction.status,
        amount_in_cents: transaction.amount,
      },
    },
    environment: 'test',
    signature: {
      properties: [
        'transaction.id',
        'transaction.status',
        'transaction.amount_in_cents',
      ],
      checksum: '',
    },
    timestamp: 1530291411,
    sent_at: '2026-01-01T00:00:00.000Z',
  };
  (body.signature as Json).checksum = computeEventChecksum(body, SECRET);
  return body;
}

describe('POST /webhooks/payment (HTTP)', () => {
  let app: INestApplication;
  let products: InMemoryProductRepository;
  let transactions: InMemoryTransactionRepository;
  const server = () => app.getHttpServer() as Server;

  async function openTransaction() {
    const res = await request(server())
      .post('/api/v1/transactions')
      .send({
        productId: PRODUCT_ID,
        quantity: 2,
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
    const body = bodyOf(res) as {
      id: string;
      reference: string;
      amounts: { totalCents: number };
    };
    return {
      id: body.id,
      reference: body.reference,
      total: body.amounts.totalCents,
    };
  }

  beforeEach(async () => {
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
      .useValue(new FakePaymentGateway())
      .overrideProvider(PAYMENT_SETTINGS)
      .useValue({ poll: { attempts: 1, intervalMs: 0 }, claimTtlMs: 60000 })
      .overrideProvider(PAYMENT_EVENT_VERIFIER)
      .useValue(new ChecksumEventVerifier(SECRET))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, []);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('settles an approved transaction from a signed event and answers 200', async () => {
    const tx = await openTransaction();
    const event = signedEvent({
      id: 'prov-1',
      reference: tx.reference,
      status: 'APPROVED',
      amount: tx.total,
    });

    const res = await request(server())
      .post('/api/v1/webhooks/payment')
      .send(event)
      .expect(200);

    expect(res.body).toEqual({ received: true });
    expect(await transactions.findById(tx.id)).toMatchObject({
      status: 'APPROVED',
      providerTransactionId: 'prov-1',
    });
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it('is idempotent when the provider retries the same event', async () => {
    const tx = await openTransaction();
    const event = signedEvent({
      id: 'prov-1',
      reference: tx.reference,
      status: 'APPROVED',
      amount: tx.total,
    });

    await request(server())
      .post('/api/v1/webhooks/payment')
      .send(event)
      .expect(200);
    await request(server())
      .post('/api/v1/webhooks/payment')
      .send(event)
      .expect(200);

    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it('accepts the checksum header when it matches', async () => {
    const tx = await openTransaction();
    const event = signedEvent({
      id: 'prov-1',
      reference: tx.reference,
      status: 'DECLINED',
      amount: tx.total,
    });
    const checksum = (event.signature as { checksum: string }).checksum;

    await request(server())
      .post('/api/v1/webhooks/payment')
      .set('X-Event-Checksum', checksum)
      .send(event)
      .expect(200);

    expect((await transactions.findById(tx.id))?.status).toBe('DECLINED');
  });

  it('rejects a forged event with 401 and changes nothing', async () => {
    const tx = await openTransaction();
    const forged = signedEvent({
      id: 'prov-1',
      reference: tx.reference,
      status: 'APPROVED',
      amount: tx.total,
    });
    (forged.signature as Json).checksum = 'F'.repeat(64);

    const res = await request(server())
      .post('/api/v1/webhooks/payment')
      .send(forged)
      .expect(401);

    expect(bodyOf(res).code).toBe('EVENT_SIGNATURE_INVALID');
    expect((await transactions.findById(tx.id))?.status).toBe('PENDING');
  });

  it('rejects a signed event whose content was altered afterwards', async () => {
    const tx = await openTransaction();
    const event = signedEvent({
      id: 'prov-1',
      reference: tx.reference,
      status: 'DECLINED',
      amount: tx.total,
    });
    ((event.data as Json).transaction as Json).status = 'APPROVED';

    await request(server())
      .post('/api/v1/webhooks/payment')
      .send(event)
      .expect(401);

    expect((await transactions.findById(tx.id))?.status).toBe('PENDING');
  });

  it('rejects a body without an event name with 422', async () => {
    const res = await request(server())
      .post('/api/v1/webhooks/payment')
      .send({})
      .expect(422);

    expect(bodyOf(res).code).toBe('EVENT_MALFORMED');
  });

  it('rejects a bare JSON string with 400 before it reaches the use case', async () => {
    await request(server())
      .post('/api/v1/webhooks/payment')
      .set('Content-Type', 'application/json')
      .send('"hello"')
      .expect(400);
  });

  it('acknowledges signed events it does not handle', async () => {
    const res = await request(server())
      .post('/api/v1/webhooks/payment')
      .send(
        signedEvent(
          { id: 'x', reference: 'x', status: 'APPROVED', amount: 1 },
          'nequi_token.updated',
        ),
      )
      .expect(200);

    expect(res.body).toEqual({ received: true });
  });

  it('acknowledges events for unknown references so the provider stops retrying', async () => {
    await request(server())
      .post('/api/v1/webhooks/payment')
      .send(
        signedEvent({
          id: 'x',
          reference: 'UNKNOWN',
          status: 'APPROVED',
          amount: 1,
        }),
      )
      .expect(200);
  });
});
