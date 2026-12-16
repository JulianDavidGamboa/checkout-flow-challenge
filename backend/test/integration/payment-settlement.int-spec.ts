/**
 * Runs against a REAL PostgreSQL (the unit tests mock Prisma, so they cannot prove these
 * guarantees). Needs migrated schema and DATABASE_URL:
 *   docker compose up -d db && npm run db:migrate && npm run test:int
 * Every run creates its own rows (unique tags) and removes them afterwards.
 */
import { ConfigService } from '@nestjs/config';
import { Money } from '../../src/domain/money/money';
import { PrismaCustomerRepository } from '../../src/infrastructure/prisma/prisma-customer.repository';
import { PrismaTransactionRepository } from '../../src/infrastructure/prisma/prisma-transaction.repository';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'Set DATABASE_URL to a migrated PostgreSQL to run the integration tests',
  );
}

const cents = (n: number): Money => {
  const result = Money.fromCents(n);
  if (!result.ok) throw new Error('fixture');
  return result.value;
};

describe('payment settlement on PostgreSQL', () => {
  const tag = `it-${Date.now()}`;
  let prisma: PrismaService;
  let transactions: PrismaTransactionRepository;
  let productId: string;
  let customerId: string;
  let counter = 0;

  const stock = async () =>
    (await prisma.product.findUniqueOrThrow({ where: { id: productId } }))
      .stock;
  const deliveries = (transactionId: string) =>
    prisma.delivery.count({ where: { transactionId } });

  const open = (quantity: number) =>
    transactions.createPending({
      reference: `${tag}-${(counter += 1)}`,
      productId,
      customerId,
      quantity,
      amounts: {
        product: cents(1000000 * quantity),
        baseFee: cents(300000),
        deliveryFee: cents(800000),
        total: cents(1000000 * quantity + 1100000),
      },
      currency: 'COP',
      delivery: {
        address: 'Calle 1 # 2-3',
        city: 'Bogota',
        region: 'Cundinamarca',
        notes: '',
      },
    });

  beforeAll(async () => {
    prisma = new PrismaService(
      new ConfigService({ DATABASE_URL: databaseUrl }),
    );
    await prisma.$connect();
    transactions = new PrismaTransactionRepository(prisma);
    const customers = new PrismaCustomerRepository(prisma);
    productId = (
      await prisma.product.create({
        data: {
          name: tag,
          description: 'integration',
          priceCents: 1000000,
          stock: 3,
          imageUrl: 'http://localhost/x.png',
        },
      })
    ).id;
    customerId = (
      await customers.upsertByEmail({
        fullName: 'Integration User',
        email: `${tag}@example.com`,
        phone: '3001234567',
      })
    ).customer.id;
  });

  afterAll(async () => {
    await prisma.delivery.deleteMany({ where: { productId } });
    await prisma.transaction.deleteMany({ where: { productId } });
    await prisma.product.delete({ where: { id: productId } });
    await prisma.customer.delete({ where: { id: customerId } });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.product.update({
      where: { id: productId },
      data: { stock: 3 },
    });
  });

  describe('payment claim', () => {
    it('lets exactly one of many concurrent requests win', async () => {
      const tx = await open(1);

      const claims = await Promise.all(
        Array.from({ length: 10 }, () =>
          transactions.claimForPayment(tx.id, 60_000),
        ),
      );

      expect(claims.filter(Boolean)).toHaveLength(1);
    });

    it('can be released, retaken when stale, and is refused once charged', async () => {
      const tx = await open(1);
      expect(await transactions.claimForPayment(tx.id, 60_000)).toBe(true);
      expect(await transactions.claimForPayment(tx.id, 60_000)).toBe(false);

      await transactions.releasePaymentClaim(tx.id);
      expect(await transactions.claimForPayment(tx.id, 60_000)).toBe(true);
      expect(await transactions.claimForPayment(tx.id, 0)).toBe(true); // stale

      await transactions.attachProviderTransaction(tx.id, 'prov-1');
      await transactions.releasePaymentClaim(tx.id); // no-op once charged
      expect(await transactions.claimForPayment(tx.id, 0)).toBe(false);
    });
  });

  describe('approval', () => {
    it('updates the status, decrements stock and creates one delivery together', async () => {
      const tx = await open(2);

      const result = await transactions.settleApproved(tx.id, 'APPROVED');

      expect(result.kind).toBe('SETTLED');
      expect(await stock()).toBe(1);
      expect(await deliveries(tx.id)).toBe(1);
      expect((await transactions.findById(tx.id))?.status).toBe('APPROVED');
    });

    it('is idempotent: a replay returns the same delivery and touches nothing', async () => {
      const tx = await open(2);
      const first = await transactions.settleApproved(tx.id, 'APPROVED');

      const replay = await transactions.settleApproved(tx.id, 'APPROVED');

      expect(replay.kind).toBe('ALREADY_FINAL');
      expect(replay).toMatchObject({
        deliveryId: first.kind === 'SETTLED' ? first.deliveryId : 'missing',
      });
      expect(await stock()).toBe(1);
      expect(await deliveries(tx.id)).toBe(1);
    });

    it('never oversells: of two approvals racing for the last unit exactly one wins', async () => {
      await prisma.product.update({
        where: { id: productId },
        data: { stock: 1 },
      });
      const [a, b] = await Promise.all([open(1), open(1)]);

      const results = await Promise.all([
        transactions.settleApproved(a.id, 'APPROVED'),
        transactions.settleApproved(b.id, 'APPROVED'),
      ]);

      expect(results.filter((r) => r.kind === 'SETTLED')).toHaveLength(1);
      expect(
        results.filter((r) => r.kind === 'STOCK_UNAVAILABLE'),
      ).toHaveLength(1);
      expect(await stock()).toBe(0);
    });

    it('rolls the loser back completely: still PENDING and without a delivery', async () => {
      await prisma.product.update({
        where: { id: productId },
        data: { stock: 1 },
      });
      const [a, b] = await Promise.all([open(1), open(1)]);
      const results = await Promise.all([
        transactions.settleApproved(a.id, 'APPROVED'),
        transactions.settleApproved(b.id, 'APPROVED'),
      ]);
      const loser = results[0].kind === 'STOCK_UNAVAILABLE' ? a : b;

      expect((await transactions.findById(loser.id))?.status).toBe('PENDING');
      expect(await deliveries(loser.id)).toBe(0);
    });
  });

  describe('unsuccessful payments and final states', () => {
    it('records a decline without touching stock or deliveries', async () => {
      const tx = await open(2);

      const result = await transactions.settleUnsuccessful(tx.id, {
        status: 'DECLINED',
        providerStatus: 'DECLINED',
        failureReason: 'rejected',
      });

      expect(result).toMatchObject({
        transaction: { status: 'DECLINED', failureReason: 'rejected' },
        deliveryId: null,
      });
      expect(await stock()).toBe(3);
    });

    it('never overwrites a final state, in either direction', async () => {
      const declined = await open(1);
      await transactions.settleUnsuccessful(declined.id, {
        status: 'DECLINED',
        providerStatus: 'DECLINED',
        failureReason: null,
      });
      const approved = await open(1);
      const settled = await transactions.settleApproved(
        approved.id,
        'APPROVED',
      );

      const afterError = await transactions.settleUnsuccessful(declined.id, {
        status: 'ERROR',
        providerStatus: 'ERROR',
        failureReason: 'late',
      });
      const downgraded = await transactions.settleUnsuccessful(approved.id, {
        status: 'ERROR',
        providerStatus: 'ERROR',
        failureReason: null,
      });
      const afterApproval = await transactions.settleApproved(
        declined.id,
        'APPROVED',
      );

      expect(afterError.transaction.status).toBe('DECLINED');
      expect(downgraded.transaction.status).toBe('APPROVED');
      expect(downgraded.deliveryId).toBe(
        settled.kind === 'SETTLED' ? settled.deliveryId : null,
      );
      expect(afterApproval.kind).toBe('ALREADY_FINAL');
      expect(await stock()).toBe(2); // only the approved unit left the shelf
    });
  });

  it('finds a transaction by reference', async () => {
    const tx = await open(1);

    expect((await transactions.findByReference(tx.reference))?.id).toBe(tx.id);
    expect(await transactions.findByReference('missing')).toBeNull();
  });
});
