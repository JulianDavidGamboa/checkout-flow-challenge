import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import { PRODUCT_REPOSITORY } from '../../../application/ports/product.repository';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import {
  InMemoryProductRepository,
  makeProduct,
  PRODUCT_ID,
} from '../../../test-support/product.fixtures';
import { configureApp } from '../configure-app';
import { ProductsModule } from './products.module';

describe('ProductsController (HTTP)', () => {
  let app: INestApplication;
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProductsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(new InMemoryProductRepository([makeProduct()]))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app, []);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /products lists products with price in cents and stock', async () => {
    const res = await request(server()).get('/api/v1/products').expect(200);

    expect(res.body).toEqual([
      {
        id: PRODUCT_ID,
        name: 'Wireless Headphones',
        description: 'Over-ear, 30h battery',
        imageUrl: 'https://img.test/headphones.jpg',
        priceCents: 18990000,
        currency: 'COP',
        stock: 5,
      },
    ]);
  });

  it('GET /products/:id returns one product', async () => {
    const res = await request(server())
      .get(`/api/v1/products/${PRODUCT_ID}`)
      .expect(200);

    expect(res.body).toMatchObject({ id: PRODUCT_ID, stock: 5 });
  });

  it('GET /products/:id returns 404 with a code for an unknown product', async () => {
    const res = await request(server())
      .get('/api/v1/products/11111111-1111-4111-8111-111111111111')
      .expect(404);

    expect(res.body).toMatchObject({ code: 'PRODUCT_NOT_FOUND' });
  });

  it('GET /products/:id returns 400 for a malformed id', async () => {
    await request(server()).get('/api/v1/products/not-a-uuid').expect(400);
  });
});
