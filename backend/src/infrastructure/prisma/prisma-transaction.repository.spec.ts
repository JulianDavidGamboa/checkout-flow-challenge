import { Money } from '../../domain/money/money';
import { PrismaTransactionRepository } from './prisma-transaction.repository';
import type { PrismaService } from './prisma.service';

const row = {
  id: 'tx-1',
  reference: 'REF-1',
  productId: 'p-1',
  customerId: 'c-1',
  quantity: 2,
  productAmountCents: 1000,
  baseFeeCents: 300,
  deliveryFeeCents: 800,
  totalCents: 2100,
  currency: 'COP',
  status: 'PENDING',
  providerTransactionId: null,
  providerStatus: null,
  failureReason: null,
  deliveryAddress: 'Calle 1',
  deliveryCity: 'Bogota',
  deliveryRegion: 'Cundinamarca',
  deliveryNotes: '',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const cents = (n: number): Money => {
  const m = Money.fromCents(n);
  if (!m.ok) throw new Error('fixture');
  return m.value;
};

function makeRepo(
  delegate: Record<string, jest.Mock>,
): PrismaTransactionRepository {
  return new PrismaTransactionRepository({
    transaction: delegate,
  } as unknown as PrismaService);
}

describe('PrismaTransactionRepository', () => {
  it('persists a PENDING transaction with flattened amounts and delivery', async () => {
    const create = jest.fn().mockResolvedValue(row);

    const tx = await makeRepo({ create }).createPending({
      reference: 'REF-1',
      productId: 'p-1',
      customerId: 'c-1',
      quantity: 2,
      amounts: {
        product: cents(1000),
        baseFee: cents(300),
        deliveryFee: cents(800),
        total: cents(2100),
      },
      currency: 'COP',
      delivery: {
        address: 'Calle 1',
        city: 'Bogota',
        region: 'Cundinamarca',
        notes: '',
      },
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        reference: 'REF-1',
        productId: 'p-1',
        customerId: 'c-1',
        quantity: 2,
        productAmountCents: 1000,
        baseFeeCents: 300,
        deliveryFeeCents: 800,
        totalCents: 2100,
        currency: 'COP',
        status: 'PENDING',
        deliveryAddress: 'Calle 1',
        deliveryCity: 'Bogota',
        deliveryRegion: 'Cundinamarca',
        deliveryNotes: '',
      },
    });
    expect(tx.status).toBe('PENDING');
    expect(tx.amounts.total.cents).toBe(2100);
    expect(tx.delivery.city).toBe('Bogota');
  });

  it('finds a transaction by id and maps it to the domain', async () => {
    const findUnique = jest.fn().mockResolvedValue(row);

    const tx = await makeRepo({ findUnique }).findById('tx-1');

    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'tx-1' } });
    expect(tx).toMatchObject({ id: 'tx-1', reference: 'REF-1', quantity: 2 });
    expect(tx?.amounts.product.cents).toBe(1000);
  });

  it('returns null when it does not exist', async () => {
    expect(
      await makeRepo({
        findUnique: jest.fn().mockResolvedValue(null),
      }).findById('x'),
    ).toBeNull();
  });

  it('throws on corrupt stored amounts', async () => {
    const findUnique = jest.fn().mockResolvedValue({ ...row, totalCents: -1 });

    await expect(makeRepo({ findUnique }).findById('tx-1')).rejects.toThrow(
      /amount/i,
    );
  });
});

describe('PrismaTransactionRepository payment operations', () => {
  const approvedRow = {
    ...row,
    status: 'APPROVED',
    providerStatus: 'APPROVED',
  };

  function makeRepoWithTx(parts: {
    transaction?: Record<string, jest.Mock>;
    product?: Record<string, jest.Mock>;
    delivery?: Record<string, jest.Mock>;
  }): PrismaTransactionRepository {
    const db = {
      transaction: parts.transaction ?? {},
      product: parts.product ?? {},
      delivery: parts.delivery ?? {},
    };
    const prisma = {
      ...db,
      $transaction: (fn: (tx: typeof db) => Promise<unknown>) => fn(db),
    };
    return new PrismaTransactionRepository(prisma as unknown as PrismaService);
  }

  describe('claimForPayment', () => {
    it('only claims a PENDING, uncharged transaction without a live claim', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });

      const claimed = await makeRepoWithTx({
        transaction: { updateMany },
      }).claimForPayment('tx-1', 60000);

      expect(claimed).toBe(true);
      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: 'tx-1',
          status: 'PENDING',
          providerTransactionId: null,
          OR: [
            { paymentStartedAt: null },
            { paymentStartedAt: { lt: expect.any(Date) as Date } },
          ],
        },
        data: { paymentStartedAt: expect.any(Date) as Date },
      });
    });

    it('reports false when someone else holds the claim', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });

      expect(
        await makeRepoWithTx({ transaction: { updateMany } }).claimForPayment(
          'tx-1',
          1,
        ),
      ).toBe(false);
    });
  });

  it('releases a claim only while no provider transaction exists', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });

    await makeRepoWithTx({ transaction: { updateMany } }).releasePaymentClaim(
      'tx-1',
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'tx-1', providerTransactionId: null },
      data: { paymentStartedAt: null },
    });
  });

  it('stores the provider transaction id', async () => {
    const update = jest.fn().mockResolvedValue(row);

    await makeRepoWithTx({ transaction: { update } }).attachProviderTransaction(
      'tx-1',
      'prov-1',
    );

    expect(update).toHaveBeenCalledWith({
      where: { id: 'tx-1' },
      data: { providerTransactionId: 'prov-1' },
    });
  });

  describe('settleApproved', () => {
    it('approves, decrements stock conditionally and creates the delivery together', async () => {
      const transaction = {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(approvedRow),
      };
      const product = { updateMany: jest.fn().mockResolvedValue({ count: 1 }) };
      const delivery = { create: jest.fn().mockResolvedValue({ id: 'del-1' }) };

      const result = await makeRepoWithTx({
        transaction,
        product,
        delivery,
      }).settleApproved('tx-1', 'APPROVED');

      expect(transaction.updateMany).toHaveBeenCalledWith({
        where: { id: 'tx-1', status: 'PENDING' },
        data: { status: 'APPROVED', providerStatus: 'APPROVED' },
      });
      expect(product.updateMany).toHaveBeenCalledWith({
        where: { id: 'p-1', stock: { gte: 2 } },
        data: { stock: { decrement: 2 } },
      });
      expect(delivery.create).toHaveBeenCalledWith({
        data: {
          transactionId: 'tx-1',
          customerId: 'c-1',
          productId: 'p-1',
          quantity: 2,
          address: 'Calle 1',
          city: 'Bogota',
          region: 'Cundinamarca',
          notes: '',
        },
      });
      expect(result).toMatchObject({
        kind: 'SETTLED',
        deliveryId: 'del-1',
        transaction: { status: 'APPROVED' },
      });
    });

    it('is idempotent: returns the stored result when it is no longer PENDING', async () => {
      const transaction = {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(approvedRow),
      };
      const product = { updateMany: jest.fn() };
      const delivery = {
        create: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ id: 'del-1' }),
      };

      const result = await makeRepoWithTx({
        transaction,
        product,
        delivery,
      }).settleApproved('tx-1', 'APPROVED');

      expect(result).toMatchObject({
        kind: 'ALREADY_FINAL',
        deliveryId: 'del-1',
      });
      expect(product.updateMany).not.toHaveBeenCalled();
      expect(delivery.create).not.toHaveBeenCalled();
    });

    it('rolls back and reports STOCK_UNAVAILABLE when the conditional decrement matches nothing', async () => {
      const transaction = {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(approvedRow),
      };
      const product = { updateMany: jest.fn().mockResolvedValue({ count: 0 }) };
      const delivery = { create: jest.fn() };

      const result = await makeRepoWithTx({
        transaction,
        product,
        delivery,
      }).settleApproved('tx-1', 'APPROVED');

      expect(result).toEqual({ kind: 'STOCK_UNAVAILABLE' });
      expect(delivery.create).not.toHaveBeenCalled();
    });

    it('rethrows unexpected database errors so the whole unit rolls back', async () => {
      const transaction = {
        updateMany: jest.fn().mockRejectedValue(new Error('connection lost')),
      };

      await expect(
        makeRepoWithTx({ transaction }).settleApproved('tx-1', 'APPROVED'),
      ).rejects.toThrow('connection lost');
    });
  });

  describe('settleUnsuccessful', () => {
    it('moves PENDING to the final status and keeps the provider status and reason', async () => {
      const declined = {
        ...row,
        status: 'DECLINED',
        failureReason: 'rejected',
      };
      const transaction = {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(declined),
      };

      const result = await makeRepoWithTx({ transaction }).settleUnsuccessful(
        'tx-1',
        {
          status: 'DECLINED',
          providerStatus: 'DECLINED',
          failureReason: 'rejected',
        },
      );

      expect(transaction.updateMany).toHaveBeenCalledWith({
        where: { id: 'tx-1', status: 'PENDING' },
        data: {
          status: 'DECLINED',
          providerStatus: 'DECLINED',
          failureReason: 'rejected',
        },
      });
      expect(result).toMatchObject({
        transaction: { status: 'DECLINED' },
        deliveryId: null,
      });
    });

    it('is idempotent when the transaction was already finalized', async () => {
      const transaction = {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(approvedRow),
      };
      const delivery = {
        findUnique: jest.fn().mockResolvedValue({ id: 'del-1' }),
      };

      const result = await makeRepoWithTx({
        transaction,
        delivery,
      }).settleUnsuccessful('tx-1', {
        status: 'ERROR',
        providerStatus: 'ERROR',
        failureReason: null,
      });

      expect(result).toMatchObject({
        transaction: { status: 'APPROVED' },
        deliveryId: 'del-1',
      });
    });
  });

  it('finds the delivery id of a transaction, or null', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({ id: 'del-1' })
      .mockResolvedValueOnce(null);
    const repo = makeRepoWithTx({ delivery: { findUnique } });

    expect(await repo.findDeliveryId('tx-1')).toBe('del-1');
    expect(await repo.findDeliveryId('tx-2')).toBeNull();
    expect(findUnique).toHaveBeenCalledWith({
      where: { transactionId: 'tx-1' },
    });
  });

  it('finds a transaction by its reference, or null', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null);
    const repo = makeRepoWithTx({ transaction: { findUnique } });

    expect(await repo.findByReference('REF-1')).toMatchObject({
      id: 'tx-1',
      reference: 'REF-1',
    });
    expect(await repo.findByReference('nope')).toBeNull();
    expect(findUnique).toHaveBeenCalledWith({ where: { reference: 'REF-1' } });
  });
});
