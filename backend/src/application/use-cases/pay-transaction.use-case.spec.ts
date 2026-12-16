import { err, ok } from '../../domain/shared/result';
import {
  InMemoryProductRepository,
  makeProduct,
  PRODUCT_ID,
} from '../../test-support/product.fixtures';
import {
  FakePaymentGateway,
  providerTx,
} from '../../test-support/fake-payment.gateway';
import {
  CUSTOMER_INPUT,
  DELIVERY,
  FixedReferenceGenerator,
  InMemoryCustomerRepository,
  InMemoryTransactionRepository,
  PRICING,
} from '../../test-support/transaction.fixtures';
import { CreateTransactionUseCase } from './create-transaction.use-case';
import { PayTransactionUseCase } from './pay-transaction.use-case';
import type { PayTransactionInput } from './pay-transaction.use-case';

const PAY: Omit<PayTransactionInput, 'transactionId'> = {
  cardToken: 'tok_card',
  acceptanceToken: 'acc-token',
  personalDataAuthToken: 'per-token',
  installments: 1,
};

async function setup(stock = 5, quantity = 2) {
  const products = new InMemoryProductRepository([makeProduct({ stock })]);
  const customers = new InMemoryCustomerRepository();
  const transactions = new InMemoryTransactionRepository(products);
  const gateway = new FakePaymentGateway();
  const sleep = jest.fn().mockResolvedValue(undefined);
  const created = await new CreateTransactionUseCase(
    products,
    customers,
    transactions,
    new FixedReferenceGenerator(),
    PRICING,
  ).execute({
    productId: PRODUCT_ID,
    quantity,
    customer: CUSTOMER_INPUT,
    delivery: DELIVERY,
  });
  if (!created.ok) throw new Error('fixture failed');
  const useCase = new PayTransactionUseCase(
    transactions,
    customers,
    products,
    gateway,
    { poll: { attempts: 3, intervalMs: 100 }, claimTtlMs: 60000 },
    sleep,
  );
  const pay = (overrides: Partial<PayTransactionInput> = {}) =>
    useCase.execute({ transactionId: created.value.id, ...PAY, ...overrides });
  const stockNow = async () => (await products.findById(PRODUCT_ID))?.stock;
  return {
    pay,
    gateway,
    transactions,
    products,
    tx: created.value,
    stockNow,
    sleep,
  };
}

describe('PayTransactionUseCase', () => {
  describe('approved payment', () => {
    it('charges once with server-side data, settles, creates the delivery and decrements stock', async () => {
      const { pay, gateway, tx, transactions, stockNow } = await setup(5, 2);
      gateway.chargeResult = ok(providerTx('PENDING', 'prov-9'));
      gateway.getResults.push(
        ok(providerTx('PENDING', 'prov-9')),
        ok(providerTx('APPROVED', 'prov-9')),
      );

      const result = await pay();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.transaction).toMatchObject({
        id: tx.id,
        status: 'APPROVED',
      });
      expect(result.value.deliveryId).toEqual(expect.any(String));
      expect(await stockNow()).toBe(3);
      expect(transactions.deliveries.get(tx.id)).toBe(result.value.deliveryId);
      expect(gateway.charges).toHaveLength(1);
      expect(gateway.charges[0]).toMatchObject({
        reference: 'REF-TEST-0001',
        currency: 'COP',
        customerEmail: 'ada@example.com',
        cardToken: 'tok_card',
        installments: 1,
        acceptanceToken: 'acc-token',
        personalDataAuthToken: 'per-token',
      });
      expect(gateway.charges[0].amount.cents).toBe(tx.amounts.total.cents);
    });
  });

  describe('unsuccessful payments', () => {
    it.each([
      ['DECLINED', 'DECLINED'],
      ['ERROR', 'ERROR'],
    ] as const)(
      'settles a %s provider result without touching stock or deliveries',
      async (provider, expected) => {
        const { pay, gateway, tx, transactions, stockNow } = await setup(5, 2);
        gateway.getResults.push(ok(providerTx(provider)));

        const result = await pay();

        expect(result).toMatchObject({
          ok: true,
          value: { transaction: { status: expected }, deliveryId: null },
        });
        expect(await stockNow()).toBe(5);
        expect(transactions.deliveries.has(tx.id)).toBe(false);
      },
    );
  });

  describe('idempotency (R15)', () => {
    it('replays a finished payment without calling the provider again', async () => {
      const { pay, gateway, stockNow } = await setup(5, 2);
      gateway.getResults.push(ok(providerTx('APPROVED')));
      const first = await pay();

      const second = await pay();

      expect(second).toEqual(first);
      expect(gateway.charges).toHaveLength(1);
      expect(gateway.getCalls).toBe(1);
      expect(await stockNow()).toBe(3);
    });

    it('replays a declined payment as declined', async () => {
      const { pay, gateway } = await setup();
      gateway.getResults.push(ok(providerTx('DECLINED')));
      await pay();

      const again = await pay();

      expect(again).toMatchObject({
        ok: true,
        value: { transaction: { status: 'DECLINED' } },
      });
      expect(gateway.charges).toHaveLength(1);
    });

    it('charges only once when two requests arrive at the same time', async () => {
      const { pay, gateway, stockNow } = await setup(5, 2);
      let release: () => void = () => undefined;
      gateway.chargeGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      gateway.getResults.push(ok(providerTx('APPROVED')));

      const first = pay();
      const second = pay();
      release();
      const results = await Promise.all([first, second]);

      expect(gateway.charges).toHaveLength(1);
      const codes = results
        .map((r) => (r.ok ? r.value.transaction.status : r.error.code))
        .sort();
      expect(codes).toEqual(['APPROVED', 'PAYMENT_IN_PROGRESS']);
      expect(await stockNow()).toBe(3);
    });
  });

  describe('guards', () => {
    it('fails with TRANSACTION_NOT_FOUND', async () => {
      const { pay } = await setup();

      expect(await pay({ transactionId: 'missing' })).toMatchObject({
        ok: false,
        error: { code: 'TRANSACTION_NOT_FOUND' },
      });
    });

    it('refuses to charge when stock ran out since the transaction was opened', async () => {
      const { pay, gateway, products } = await setup(5, 2);
      products.setStock(PRODUCT_ID, 1);

      const result = await pay();

      expect(result).toMatchObject({
        ok: false,
        error: { code: 'STOCK_INSUFFICIENT' },
      });
      expect(gateway.charges).toHaveLength(0);
    });
  });

  describe('charge failures', () => {
    it('maps a provider rejection to PAYMENT_REJECTED and lets the customer retry', async () => {
      const { pay, gateway } = await setup();
      gateway.chargeResult = err({
        kind: 'VALIDATION',
        message: 'rejected',
        messages: ['El token de aceptación ya fue usado'],
      });

      const failed = await pay();

      expect(failed).toMatchObject({
        ok: false,
        error: {
          code: 'PAYMENT_REJECTED',
          message: 'El token de aceptación ya fue usado',
        },
      });

      gateway.chargeResult = ok(providerTx('PENDING'));
      gateway.getResults.push(ok(providerTx('APPROVED')));
      expect((await pay()).ok).toBe(true);
      expect(gateway.charges).toHaveLength(2);
    });

    it('maps an unavailable provider to PAYMENT_PROVIDER_UNAVAILABLE and releases the claim', async () => {
      const { pay, gateway, transactions, tx } = await setup();
      gateway.chargeResult = err({
        kind: 'UNAVAILABLE',
        message: 'down',
        messages: [],
      });

      const result = await pay();

      expect(result).toMatchObject({
        ok: false,
        error: { code: 'PAYMENT_PROVIDER_UNAVAILABLE' },
      });
      expect(transactions.claims.has(tx.id)).toBe(false);
    });
  });

  describe('slow or unreachable settlement', () => {
    it('keeps the transaction PENDING when polling gives up, then resumes without charging again', async () => {
      const { pay, gateway, transactions, tx, stockNow } = await setup(5, 2);
      gateway.chargeResult = ok(providerTx('PENDING', 'prov-9'));
      for (let i = 0; i < 3; i += 1)
        gateway.getResults.push(ok(providerTx('PENDING', 'prov-9')));

      const first = await pay();

      expect(first).toMatchObject({
        ok: true,
        value: { transaction: { status: 'PENDING' }, deliveryId: null },
      });
      expect(transactions.transactions[0].providerTransactionId).toBe('prov-9');
      expect(await stockNow()).toBe(5);

      gateway.getResults.push(ok(providerTx('APPROVED', 'prov-9')));
      const second = await pay();

      expect(second).toMatchObject({
        ok: true,
        value: { transaction: { id: tx.id, status: 'APPROVED' } },
      });
      expect(gateway.charges).toHaveLength(1);
      expect(await stockNow()).toBe(3);
    });

    it('stays PENDING when the status read itself fails', async () => {
      const { pay, gateway } = await setup();
      gateway.getResults.push(
        err({ kind: 'UNAVAILABLE', message: 'down', messages: [] }),
      );

      const result = await pay();

      expect(result).toMatchObject({
        ok: true,
        value: { transaction: { status: 'PENDING' } },
      });
    });
  });

  describe('stock vanished between approval and settlement', () => {
    it('does not oversell: records ERROR with a reason and no delivery', async () => {
      const { pay, gateway, transactions, products, tx } = await setup(5, 2);
      gateway.getResults.push(ok(providerTx('APPROVED')));
      const original = transactions.settleApproved.bind(transactions);
      transactions.settleApproved = (id) => {
        products.setStock(PRODUCT_ID, 1);
        return original(id);
      };

      const result = await pay();

      expect(result).toMatchObject({
        ok: true,
        value: {
          transaction: {
            status: 'ERROR',
            failureReason: 'STOCK_UNAVAILABLE_AFTER_PAYMENT',
          },
          deliveryId: null,
        },
      });
      expect(transactions.deliveries.has(tx.id)).toBe(false);
      expect((await products.findById(PRODUCT_ID))?.stock).toBe(1);
    });
  });
});
