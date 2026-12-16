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

  it('never overwrites a stored customer: nobody has proven they own the email', async () => {
    const delegate = {
      findUnique: jest.fn().mockResolvedValue(row),
      update: jest.fn(),
      create: jest.fn(),
    };

    const result = await makeRepo(delegate).upsertByEmail({
      ...input,
      fullName: 'Mallory',
      phone: '3109999999',
    });

    expect(delegate.update).not.toHaveBeenCalled();
    expect(delegate.create).not.toHaveBeenCalled();
    expect(result.created).toBe(false);
    expect(result.customer.id).toBe('c-1');
  });

  it('does not reveal the stored name or phone to whoever knows the email', async () => {
    const delegate = {
      findUnique: jest.fn().mockResolvedValue({
        ...row,
        fullName: 'Stored Name',
        phone: '3001111111',
      }),
    };

    const { customer } = await makeRepo(delegate).upsertByEmail({
      ...input,
      fullName: 'Mallory',
      phone: '3109999999',
    });

    expect(customer).toEqual({
      id: 'c-1',
      email: input.email,
      fullName: 'Mallory',
      phone: '3109999999',
    });
  });

  it('recovers from a concurrent insert (unique violation) without overwriting', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const delegate = {
      findUnique: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(row),
      create: jest.fn().mockRejectedValue(conflict),
      update: jest.fn(),
    };

    const result = await makeRepo(delegate).upsertByEmail(input);

    expect(result.created).toBe(false);
    expect(result.customer.id).toBe('c-1');
    expect(delegate.update).not.toHaveBeenCalled();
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
