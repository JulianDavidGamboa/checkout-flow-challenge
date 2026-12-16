import { PrismaReadinessProbe } from './prisma-readiness.probe';
import type { PrismaService } from './prisma.service';

describe('PrismaReadinessProbe', () => {
  it('is ready when the database answers a trivial query', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };

    await expect(
      new PrismaReadinessProbe(prisma as unknown as PrismaService).isReady(),
    ).resolves.toBe(true);
  });

  it('rejects when the database cannot be reached', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('down')),
    };

    await expect(
      new PrismaReadinessProbe(prisma as unknown as PrismaService).isReady(),
    ).rejects.toThrow('down');
  });
});
