import {
  CUSTOMER_INPUT,
  InMemoryCustomerRepository,
} from '../../test-support/transaction.fixtures';
import { UpsertCustomerUseCase } from './upsert-customer.use-case';

describe('UpsertCustomerUseCase', () => {
  it('creates a customer the first time and flags it as created', async () => {
    const useCase = new UpsertCustomerUseCase(new InMemoryCustomerRepository());

    const result = await useCase.execute(CUSTOMER_INPUT);

    expect(result).toMatchObject({ ok: true, value: { created: true } });
  });

  it('updates the existing customer with the same email', async () => {
    const repo = new InMemoryCustomerRepository();
    const useCase = new UpsertCustomerUseCase(repo);
    await useCase.execute(CUSTOMER_INPUT);

    const result = await useCase.execute({
      ...CUSTOMER_INPUT,
      fullName: 'Ada L.',
    });

    expect(result).toMatchObject({ ok: true, value: { created: false } });
    expect(repo.customers).toHaveLength(1);
    expect(repo.customers[0].fullName).toBe('Ada L.');
  });
});
