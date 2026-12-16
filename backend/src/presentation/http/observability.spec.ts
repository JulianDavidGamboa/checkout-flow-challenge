import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { PAYMENT_GATEWAY } from '../../application/ports/payment-gateway';
import { READINESS_PROBE } from '../../application/ports/readiness-probe';
import { FakePaymentGateway } from '../../test-support/fake-payment.gateway';
import { configureApp } from './configure-app';

async function bootApp(isReady: () => Promise<boolean>) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PAYMENT_GATEWAY)
    .useValue(new FakePaymentGateway())
    .overrideProvider(READINESS_PROBE)
    .useValue({ isReady })
    .compile();
  const app = moduleRef.createNestApplication({ bufferLogs: true });
  configureApp(app, ['http://allowed.test']);
  await app.init();
  return app;
}

describe('observability', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
  });

  it('puts a request id on every response', async () => {
    app = await bootApp(() => Promise.resolve(true));

    const res = await request(app.getHttpServer() as Server).get(
      '/api/v1/health',
    );

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('echoes the id the caller sent so a trace can be followed across services', async () => {
    app = await bootApp(() => Promise.resolve(true));

    const res = await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .set('X-Request-Id', 'caller-trace-0001');

    expect(res.headers['x-request-id']).toBe('caller-trace-0001');
  });

  it('replaces an unsafe id instead of echoing it', async () => {
    app = await bootApp(() => Promise.resolve(true));

    const res = await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .set('X-Request-Id', 'bad id with spaces');

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('lets the browser read the request id across origins', async () => {
    app = await bootApp(() => Promise.resolve(true));

    const res = await request(app.getHttpServer() as Server)
      .get('/api/v1/health')
      .set('Origin', 'http://allowed.test');

    expect(res.headers['access-control-expose-headers']).toContain(
      'X-Request-Id',
    );
  });

  it('answers 200 on /health/ready when the database is reachable', async () => {
    app = await bootApp(() => Promise.resolve(true));

    const res = await request(app.getHttpServer() as Server).get(
      '/api/v1/health/ready',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ready' });
  });

  it('answers 503 on /health/ready when the database is down, still with a request id', async () => {
    app = await bootApp(() =>
      Promise.reject(new Error('ECONNREFUSED 10.0.0.5')),
    );

    const res = await request(app.getHttpServer() as Server).get(
      '/api/v1/health/ready',
    );

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'unavailable' });
    expect(JSON.stringify(res.body)).not.toContain('10.0.0.5');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('keeps liveness green when the database is down', async () => {
    app = await bootApp(() => Promise.reject(new Error('down')));

    const res = await request(app.getHttpServer() as Server).get(
      '/api/v1/health',
    );

    expect(res.status).toBe(200);
  });
});
