import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { PAYMENT_GATEWAY } from '../../application/ports/payment-gateway';
import { Money } from '../../domain/money/money';
import type { Transaction } from '../../domain/transaction/transaction';
import { FakePaymentGateway } from '../../test-support/fake-payment.gateway';
import { makeProduct } from '../../test-support/product.fixtures';
import { configureApp } from './configure-app';
import { presentProduct } from './products/product.presenter';
import {
  PAYMENT_RESPONSE_SCHEMA,
  PRODUCT_RESPONSE_SCHEMA,
  TRANSACTION_RESPONSE_SCHEMA,
} from './swagger-schemas';
import {
  presentPayment,
  presentTransaction,
} from './transactions/transaction.presenter';

interface OpenApiDocument {
  openapi: string;
  info: { title: string };
  paths: Record<
    string,
    Record<string, { responses: Record<string, unknown>; tags?: string[] }>
  >;
}

const cents = (n: number): Money => {
  const result = Money.fromCents(n);
  if (!result.ok) throw new Error('fixture');
  return result.value;
};

describe('API documentation', () => {
  let app: INestApplication;
  let doc: OpenApiDocument;
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(new FakePaymentGateway())
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, []);
    await app.init();
    doc = (await request(server()).get('/docs-json').expect(200))
      .body as OpenApiDocument;
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves a valid OpenAPI document', () => {
    expect(doc.openapi).toMatch(/^3\./);
    expect(doc.info.title).toBe('Checkout API');
  });

  it.each([
    ['get', '/api/v1/health'],
    ['get', '/api/v1/products'],
    ['get', '/api/v1/products/{id}'],
    ['post', '/api/v1/customers'],
    ['post', '/api/v1/transactions'],
    ['get', '/api/v1/transactions/{id}'],
    ['post', '/api/v1/transactions/{id}/pay'],
    ['get', '/api/v1/payments/acceptance'],
    ['post', '/api/v1/webhooks/payment'],
  ])('documents %s %s', (method, path) => {
    expect(doc.paths[path]?.[method]).toBeDefined();
  });

  it('documents every status the pay endpoint can return, including rate limiting', () => {
    const statuses = Object.keys(
      doc.paths['/api/v1/transactions/{id}/pay'].post.responses,
    );

    expect(statuses).toEqual(
      expect.arrayContaining(['200', '202', '404', '409', '422', '429', '502']),
    );
  });

  it('documents the webhook rejections', () => {
    const statuses = Object.keys(
      doc.paths['/api/v1/webhooks/payment'].post.responses,
    );

    expect(statuses).toEqual(expect.arrayContaining(['200', '401', '422']));
  });

  it('groups routes by tag', () => {
    expect(doc.paths['/api/v1/products'].get.tags).toEqual(['products']);
    expect(doc.paths['/api/v1/transactions/{id}/pay'].post.tags).toEqual([
      'transactions',
    ]);
  });

  describe('response schemas follow the real presenters', () => {
    const keysOf = (schema: { properties: Record<string, unknown> }) =>
      Object.keys(schema.properties).sort();

    it('product', () => {
      expect(keysOf(PRODUCT_RESPONSE_SCHEMA)).toEqual(
        Object.keys(presentProduct(makeProduct())).sort(),
      );
    });

    it('transaction and payment', () => {
      const tx: Transaction = {
        id: 'id',
        reference: 'REF',
        productId: 'p',
        customerId: 'c',
        quantity: 1,
        amounts: {
          product: cents(1),
          baseFee: cents(1),
          deliveryFee: cents(1),
          total: cents(3),
        },
        currency: 'COP',
        status: 'PENDING',
        providerTransactionId: null,
        failureReason: null,
        delivery: { address: 'a', city: 'b', region: 'c', notes: '' },
        createdAt: new Date(),
      };

      expect(keysOf(TRANSACTION_RESPONSE_SCHEMA)).toEqual(
        Object.keys(presentTransaction(tx)).sort(),
      );
      expect(keysOf(PAYMENT_RESPONSE_SCHEMA)).toEqual(
        Object.keys(
          presentPayment({ transaction: tx, deliveryId: null }),
        ).sort(),
      );
    });
  });

  describe('UI', () => {
    it('serves the interactive docs at /docs', async () => {
      const res = await request(server()).get('/docs').redirects(1).expect(200);

      expect(res.headers['content-type']).toMatch(/html/);
    });

    it('relaxes the content security policy only for the docs UI', async () => {
      const docs = await request(server()).get('/docs').redirects(1);
      const api = await request(server()).get('/api/v1/health');

      expect(String(docs.headers['content-security-policy'])).toContain(
        "script-src 'self' 'unsafe-inline'",
      );
      expect(String(api.headers['content-security-policy'])).toContain(
        "script-src 'self'",
      );
      expect(String(api.headers['content-security-policy'])).not.toMatch(
        /script-src[^;]*unsafe-inline/,
      );
    });
  });
});
