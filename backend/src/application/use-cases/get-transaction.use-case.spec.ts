import {
  CUSTOMER_INPUT,
  DELIVERY,
  InMemoryTransactionRepository,
  PRICING,
} from '../../test-support/transaction.fixtures';
import { calculateAmounts } from '../../domain/pricing/calculate-amounts';
import { makeProduct } from '../../test-support/product.fixtures';
import { GetTransactionUseCase } from './get-transaction.use-case';

describe('GetTransactionUseCase', () => {
  it('returns the stored transaction', async () => {
    const repo = new InMemoryTransactionRepository();
    const product = makeProduct();
    const amounts = calculateAmounts({
      unitPrice: product.price,
      quantity: 1,
      ...PRICING,
    });
    if (!amounts.ok) throw new Error('fixture');
    const created = await repo.createPending({
      reference: 'REF-1',
      productId: product.id,
      customerId: CUSTOMER_INPUT.email,
      quantity: 1,
      amounts: amounts.value,
      currency: 'COP',
      delivery: DELIVERY,
    });

    const result = await new GetTransactionUseCase(repo).execute(created.id);

    expect(result).toEqual({ ok: true, value: created });
  });

  it('fails with TRANSACTION_NOT_FOUND for an unknown id', async () => {
    const result = await new GetTransactionUseCase(
      new InMemoryTransactionRepository(),
    ).execute('missing');

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'TRANSACTION_NOT_FOUND' },
    });
  });
});
