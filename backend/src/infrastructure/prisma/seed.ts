import { PrismaPg } from '@prisma/adapter-pg';
import {
  databaseSettingsFromEnv,
  toPgPoolConfig,
} from '../config/database.config';
import { PrismaClient } from './generated/client';

// Photos live in frontend/public/products and are served by the same origin as the app.
const img = (name: string) => `/products/${name}.webp`;

// Prices are COP cents. Includes edge cases: stock 1 (last unit) and stock 0 (sold out).
const products = [
  {
    id: '3f1c2a9e-5b7d-4c1a-9a43-0d6f8e2b7a10',
    name: 'Wireless Headphones',
    description:
      'Over-ear Bluetooth headphones with noise cancelling and 30 hours of battery.',
    imageUrl: img('headphones'),
    priceCents: 18990000,
    stock: 12,
  },
  {
    id: '7a2e9c14-8d3b-4f6a-b1c5-2e9d4a6f8b31',
    name: 'Mechanical Keyboard',
    description: 'Compact 75% mechanical keyboard with hot-swappable switches.',
    imageUrl: img('keyboard'),
    priceCents: 24990000,
    stock: 8,
  },
  {
    id: 'b4d6e8f0-1a2c-4b3d-8e5f-6a7b8c9d0e12',
    name: 'Ergonomic Mouse',
    description: 'Wireless vertical mouse designed to reduce wrist strain.',
    imageUrl: img('mouse'),
    priceCents: 9990000,
    stock: 25,
  },
  {
    id: 'c5e7f901-2b3d-4c4e-9f60-7b8c9d0e1f23',
    name: '4K Monitor 27"',
    description: '27-inch IPS monitor, 4K UHD, USB-C with 65W power delivery.',
    imageUrl: img('monitor'),
    priceCents: 129990000,
    stock: 1,
  },
  {
    id: 'd6f80a12-3c4e-4d5f-a071-8c9d0e1f2a34',
    name: 'Laptop Stand',
    description:
      'Adjustable aluminum stand compatible with 10-17 inch laptops.',
    imageUrl: img('stand'),
    priceCents: 5990000,
    stock: 40,
  },
  {
    id: 'e7091b23-4d5f-4e60-b182-9d0e1f2a3b45',
    name: 'Webcam 1080p',
    description: 'Full HD webcam with autofocus and dual microphones.',
    imageUrl: img('webcam'),
    priceCents: 14990000,
    stock: 0,
  },
];

async function main(): Promise<void> {
  const prisma = new PrismaClient({
    adapter: new PrismaPg(toPgPoolConfig(databaseSettingsFromEnv(process.env))),
  });
  try {
    for (const product of products) {
      await prisma.product.upsert({
        where: { id: product.id },
        update: product,
        create: product,
      });
    }
    console.log(`Seeded ${products.length} products`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
