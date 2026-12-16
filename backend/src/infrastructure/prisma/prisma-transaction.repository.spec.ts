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
