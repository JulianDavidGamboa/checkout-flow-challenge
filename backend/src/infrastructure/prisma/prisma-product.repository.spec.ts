import { PrismaProductRepository } from './prisma-product.repository';
import type { PrismaService } from './prisma.service';

const row = {
  id: '3f1c2a9e-5b7d-4c1a-9a43-0d6f8e2b7a10',
  name: 'Wireless Headphones',
  description: 'Over-ear',
  imageUrl: 'https://img.test/h.jpg',
  priceCents: 18990000,
  stock: 5,
  createdAt: new Date(),
};

function makeRepository(
  delegate: Record<string, jest.Mock>,
): PrismaProductRepository {
  return new PrismaProductRepository({
    product: delegate,
  } as unknown as PrismaService);
}

describe('PrismaProductRepository', () => {
  it('maps rows to domain products ordered by name', async () => {
    const findMany = jest.fn().mockResolvedValue([row]);

    const products = await makeRepository({ findMany }).findAll();

    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({ id: row.id, name: row.name, stock: 5 });
    expect(products[0].price.cents).toBe(18990000);
  });

  it('returns a product by id', async () => {
    const findUnique = jest.fn().mockResolvedValue(row);

    const product = await makeRepository({ findUnique }).findById(row.id);

    expect(findUnique).toHaveBeenCalledWith({ where: { id: row.id } });
    expect(product?.price.cents).toBe(18990000);
  });

  it('returns null when the product does not exist', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);

    expect(await makeRepository({ findUnique }).findById('missing')).toBeNull();
  });

  it('throws when a stored price is corrupt instead of leaking bad data', async () => {
    const findUnique = jest.fn().mockResolvedValue({ ...row, priceCents: -5 });

    await expect(
      makeRepository({ findUnique }).findById(row.id),
    ).rejects.toThrow(/price/i);
  });
});
