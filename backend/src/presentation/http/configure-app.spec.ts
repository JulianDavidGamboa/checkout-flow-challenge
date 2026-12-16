import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { configureApp } from './configure-app';

describe('configureApp', () => {
  let app: INestApplication;
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, ['http://allowed.test']);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves routes under the /api/v1 prefix', async () => {
    await request(server()).get('/api/v1/health').expect(200, { status: 'ok' });
    await request(server()).get('/health').expect(404);
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(server()).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for configured origins', async () => {
    const allowed = await request(server())
      .get('/api/v1/health')
      .set('Origin', 'http://allowed.test');
    const denied = await request(server())
      .get('/api/v1/health')
      .set('Origin', 'http://evil.test');

    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://allowed.test',
    );
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
