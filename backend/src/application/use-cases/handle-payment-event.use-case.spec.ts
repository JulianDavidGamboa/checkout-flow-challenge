import { err, ok } from '../../domain/shared/result';
import { FakeEventVerifier } from '../../test-support/fake-event.verifier';
import {
  FakePaymentGateway,
  providerTx,
} from '../../test-support/fake-payment.gateway';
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
import type { VerifiedPaymentEvent } from '../ports/payment-event-verifier';
import { CreateTransactionUseCase } from './create-transaction.use-case';
import { HandlePaymentEventUseCase } from './handle-payment-event.use-case';
import { PayTransactionUseCase } from './pay-transaction.use-case';

async function setup(stock = 5, quantity = 2) {
  const products = new InMemoryProductRepository([makeProduct({ stock })]);
  const customers = new InMemoryCustomerRepository();
  const transactions = new InMemoryTransactionRepository(products);
  const verifier = new FakeEventVerifier();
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
  const tx = created.value;
  const handle = new HandlePaymentEventUseCase(verifier, transactions);

  const eventFor = (
    status: string,
    overrides: Partial<{
      id: string;
      reference: string;
      amountCents: number;
    }> = {},
  ): VerifiedPaymentEvent => ({
    event: 'transaction.updated',
    transaction: {
      id: 'prov-1',
      reference: tx.reference,
      status,
      amountCents: tx.amounts.total.cents,
      ...overrides,
    },
  });
  const run = (event: VerifiedPaymentEvent) => {
    verifier.next = ok(event);
    return handle.execute({ body: {}, checksumHeader: undefined });
  };
  return {
    run,
    eventFor,
    verifier,
    handle,
    transactions,
    products,
    customers,
    tx,
  };
}

describe('HandlePaymentEventUseCase', () => {
  it('settles an APPROVED event: status, stock, delivery and provider id', async () => {
    const { run, eventFor, transactions, products, tx } = await setup(5, 2);

    const result = await run(eventFor('APPROVED'));

    expect(result).toEqual({
      ok: true,
      value: { result: 'SETTLED', status: 'APPROVED' },
    });
    const stored = await transactions.findById(tx.id);
    expect(stored).toMatchObject({
      status: 'APPROVED',
      providerTransactionId: 'prov-1',
    });
    expect(transactions.deliveries.has(tx.id)).toBe(true);
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it.each(['DECLINED', 'ERROR', 'VOIDED'])(
    'settles a %s event without touching stock or deliveries',
    async (status) => {
      const { run, eventFor, transactions, products, tx } = await setup(5, 2);

      const result = await run(eventFor(status));

      expect(result).toMatchObject({
        ok: true,
        value: {
          result: 'SETTLED',
          status: status === 'DECLINED' ? 'DECLINED' : 'ERROR',
        },
      });
      expect(transactions.deliveries.has(tx.id)).toBe(false);
      expect((await products.findById(PRODUCT_ID))?.stock).toBe(5);
    },
  );

  it('is idempotent: delivering the same event again changes nothing', async () => {
    const { run, eventFor, products } = await setup(5, 2);
    await run(eventFor('APPROVED'));

    const again = await run(eventFor('APPROVED'));

    expect(again).toEqual({
      ok: true,
      value: { result: 'SETTLED', status: 'APPROVED' },
    });
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
  });

  it('never downgrades a final transaction', async () => {
    const { run, eventFor, transactions, tx } = await setup();
    await run(eventFor('APPROVED'));

    await run(eventFor('VOIDED'));

    expect((await transactions.findById(tx.id))?.status).toBe('APPROVED');
    expect(transactions.deliveries.has(tx.id)).toBe(true);
  });

  it('ignores events that are not final', async () => {
    const { run, eventFor, transactions, tx } = await setup();

    expect(await run(eventFor('PENDING'))).toEqual({
      ok: true,
      value: { result: 'IGNORED', reason: 'NOT_FINAL' },
    });
    expect((await transactions.findById(tx.id))?.status).toBe('PENDING');
  });

  it('ignores other event types', async () => {
    const { run } = await setup();

    expect(
      await run({ event: 'nequi_token.updated', transaction: null }),
    ).toEqual({
      ok: true,
      value: { result: 'IGNORED', reason: 'UNSUPPORTED_EVENT' },
    });
  });

  it('acknowledges but ignores an unknown reference', async () => {
    const { run, eventFor } = await setup();

    expect(await run(eventFor('APPROVED', { reference: 'NOPE' }))).toEqual({
      ok: true,
      value: { result: 'IGNORED', reason: 'UNKNOWN_REFERENCE' },
    });
  });

  it('refuses to settle when the amount differs from what we charged', async () => {
    const { run, eventFor, transactions, products, tx } = await setup();

    const result = await run(eventFor('APPROVED', { amountCents: 1 }));

    expect(result).toEqual({
      ok: true,
      value: { result: 'IGNORED', reason: 'AMOUNT_MISMATCH' },
    });
    expect((await transactions.findById(tx.id))?.status).toBe('PENDING');
    expect((await products.findById(PRODUCT_ID))?.stock).toBe(5);
  });

  it('does not oversell when stock ran out: stores ERROR with a reason', async () => {
    const { run, eventFor, transactions, products, tx } = await setup(5, 2);
    products.setStock(PRODUCT_ID, 1);

    const result = await run(eventFor('APPROVED'));

    expect(result).toEqual({
      ok: true,
      value: { result: 'SETTLED', status: 'ERROR' },
    });
    expect(await transactions.findById(tx.id)).toMatchObject({
      status: 'ERROR',
      failureReason: 'STOCK_UNAVAILABLE_AFTER_PAYMENT',
    });
    expect(transactions.deliveries.has(tx.id)).toBe(false);
  });

  it('keeps an already stored provider transaction id', async () => {
    const { run, eventFor, transactions, tx } = await setup();
    await transactions.attachProviderTransaction(tx.id, 'prov-original');

    await run(eventFor('DECLINED', { id: 'prov-other' }));

    expect((await transactions.findById(tx.id))?.providerTransactionId).toBe(
      'prov-original',
    );
  });

  describe('rejections from the verifier', () => {
    it.each([
      ['INVALID_SIGNATURE', 'EVENT_SIGNATURE_INVALID'],
      ['MALFORMED', 'EVENT_MALFORMED'],
    ] as const)(
      'maps %s to %s and changes nothing',
      async (rejection, code) => {
        const { handle, verifier, transactions, tx } = await setup();
        verifier.next = err(rejection);

        const result = await handle.execute({
          body: {},
          checksumHeader: 'abc',
        });

        expect(result).toMatchObject({ ok: false, error: { code } });
        expect((await transactions.findById(tx.id))?.status).toBe('PENDING');
      },
    );

    it('passes the body and the checksum header to the verifier', async () => {
      const { handle, verifier } = await setup();
      verifier.next = err('INVALID_SIGNATURE');

      await handle.execute({ body: { a: 1 }, checksumHeader: 'abc' });

      expect(verifier.calls).toEqual([
        { body: { a: 1 }, checksumHeader: 'abc' },
      ]);
    });
  });

  describe('racing the synchronous pay flow', () => {
    it('a webhook that lands first wins; pay then returns the stored result without double effects', async () => {
      const { run, eventFor, transactions, products, customers, tx } =
        await setup(5, 2);
      const gateway = new FakePaymentGateway();
      gateway.getResults.push(ok(providerTx('APPROVED', 'prov-1')));
      const pay = new PayTransactionUseCase(
        transactions,
        customers,
        products,
        gateway,
        { poll: { attempts: 2, intervalMs: 0 }, claimTtlMs: 60000 },
        () => Promise.resolve(),
      );
      await run(eventFor('APPROVED'));

      const result = await pay.execute({
        transactionId: tx.id,
        cardToken: 't',
        acceptanceToken: 'a',
        personalDataAuthToken: 'p',
        installments: 1,
      });

      expect(result).toMatchObject({
        ok: true,
        value: { transaction: { status: 'APPROVED' } },
      });
      expect(gateway.charges).toHaveLength(0);
      expect((await products.findById(PRODUCT_ID))?.stock).toBe(3);
    });
  });
});
