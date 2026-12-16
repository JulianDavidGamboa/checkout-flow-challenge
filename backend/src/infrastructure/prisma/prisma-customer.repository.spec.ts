import { Prisma } from './generated/client';
import { PrismaCustomerRepository } from './prisma-customer.repository';
import type { PrismaService } from './prisma.service';

const input = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '3001234567',
};
const row = { id: 'c-1', ...input, createdAt: new Date() };

function makeRepo(
  delegate: Record<string, jest.Mock>,
): PrismaCustomerRepository {
  return new PrismaCustomerRepository({
    customer: delegate,
  } as unknown as PrismaService);
}

describe('PrismaCustomerRepository', () => {
  it('creates a new customer when the email is unknown', async () => {
    const delegate = {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(row),
    };

    const result = await makeRepo(delegate).upsertByEmail(input);

    expect(delegate.create).toHaveBeenCalledWith({ data: input });
    expect(result).toEqual({
      customer: { id: 'c-1', ...input },
      created: true,
    });
  });

  it('updates name and phone when the email already exists', async () => {
    const delegate = {
      findUnique: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue({ ...row, fullName: 'Ada L.' }),
    };

    const result = await makeRepo(delegate).upsertByEmail({
      ...input,
      fullName: 'Ada L.',
    });

    expect(delegate.update).toHaveBeenCalledWith({
      where: { email: input.email },
      data: { fullName: 'Ada L.', phone: input.phone },
    });
    expect(result.created).toBe(false);
    expect(result.customer.fullName).toBe('Ada L.');
  });

  it('recovers from a concurrent insert (unique violation) by updating', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const delegate = {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue(conflict),
      update: jest.fn().mockResolvedValue(row),
    };

    const result = await makeRepo(delegate).upsertByEmail(input);

    expect(result.created).toBe(false);
    expect(delegate.update).toHaveBeenCalled();
  });

  it('rethrows unexpected database errors', async () => {
    const delegate = {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue(new Error('db down')),
    };

    await expect(makeRepo(delegate).upsertByEmail(input)).rejects.toThrow(
      'db down',
    );
  });

  it('finds a customer by id', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null);
    const repo = makeRepo({ findUnique });

    expect(await repo.findById('c-1')).toEqual({ id: 'c-1', ...input });
    expect(await repo.findById('nope')).toBeNull();
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'c-1' } });
  });
});
