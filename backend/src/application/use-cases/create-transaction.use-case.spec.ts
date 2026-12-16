import {
  InMemoryProductRepository,
  makeProduct,
  PRODUCT_ID,
} from '../../test-support/product.fixtures';
import {
  CUSTOMER_INPUT,
  DELIVERY,
  FixedReferenceGenerator,
  InMemoryCustomerRepository,
  InMemoryTransactionRepository,
  PRICING,
} from '../../test-support/transaction.fixtures';
import { CreateTransactionUseCase } from './create-transaction.use-case';

function setup(stock = 5) {
  const customers = new InMemoryCustomerRepository();
  const transactions = new InMemoryTransactionRepository();
  const products = new InMemoryProductRepository([makeProduct({ stock })]);
  const useCase = new CreateTransactionUseCase(
    products,
    customers,
    transactions,
    new FixedReferenceGenerator(),
    PRICING,
  );
  return { useCase, customers, transactions };
}

const input = (quantity: number, productId = PRODUCT_ID) => ({
  productId,
  quantity,
  customer: CUSTOMER_INPUT,
  delivery: DELIVERY,
});

describe('CreateTransactionUseCase', () => {
  it('creates a PENDING transaction with server-computed amounts', async () => {
    const { useCase, transactions } = setup();

    const result = await useCase.execute(input(2));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const tx = result.value;
    expect(tx.status).toBe('PENDING');
    expect(tx.reference).toBe('REF-TEST-0001');
    expect(tx.quantity).toBe(2);
    expect(tx.amounts.product.cents).toBe(37980000);
    expect(tx.amounts.baseFee.cents).toBe(300000);
    expect(tx.amounts.deliveryFee.cents).toBe(800000);
    expect(tx.amounts.total.cents).toBe(39080000);
    expect(tx.currency).toBe('COP');
    expect(tx.delivery).toEqual(DELIVERY);
    expect(transactions.transactions).toHaveLength(1);
  });

  it('links the transaction to the upserted customer', async () => {
    const { useCase, customers } = setup();

    const result = await useCase.execute(input(1));

    expect(result.ok && result.value.customerId).toBe(
      customers.customers[0].id,
    );
  });

  it('accepts a quantity equal to the available stock', async () => {
    const { useCase } = setup(3);

    expect((await useCase.execute(input(3))).ok).toBe(true);
  });

  it('fails with PRODUCT_NOT_FOUND and creates nothing', async () => {
    const { useCase, customers, transactions } = setup();

    const result = await useCase.execute(
      input(1, '11111111-1111-4111-8111-111111111111'),
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'PRODUCT_NOT_FOUND' },
    });
    expect(customers.customers).toHaveLength(0);
    expect(transactions.transactions).toHaveLength(0);
  });

  it.each([
    [0, 1],
    [2, 3],
  ])(
    'fails with STOCK_INSUFFICIENT when stock=%i and quantity=%i',
    async (stock, quantity) => {
      const { useCase, customers, transactions } = setup(stock);

      const result = await useCase.execute(input(quantity));

      expect(result).toMatchObject({
        ok: false,
        error: { code: 'STOCK_INSUFFICIENT' },
      });
      expect(customers.customers).toHaveLength(0);
      expect(transactions.transactions).toHaveLength(0);
    },
  );

  it('fails with QUANTITY_LIMIT_EXCEEDED above the per-order maximum', async () => {
    const { useCase } = setup(100);

    const result = await useCase.execute(input(6));

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'QUANTITY_LIMIT_EXCEEDED' },
    });
  });

  it.each([0, -1, 1.5])(
    'fails with INVALID_QUANTITY for quantity %p',
    async (quantity) => {
      const { useCase } = setup();

      const result = await useCase.execute(input(quantity));

      expect(result).toMatchObject({
        ok: false,
        error: { code: 'INVALID_QUANTITY' },
      });
    },
  );
});
