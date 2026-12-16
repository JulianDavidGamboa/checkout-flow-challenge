import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node src/infrastructure/prisma/seed.ts',
  },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
