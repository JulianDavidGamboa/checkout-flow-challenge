import { makeStore } from '../../app/store';
import { ApiError } from '../../shared/api/http';
import { FakeProductsApi } from '../../test-support/products';
import { FakeTransactionsApi, makeTransaction } from '../../test-support/transactions';
import {
  cancelCheckout,
  resetCheckout,
  saveDelivery,
  startCheckout,
  transactionCreated,
} from './checkoutSlice';
import {
  openTransaction,
  selectTransaction,
  selectTransactionError,
  selectTransactionStatus,
} from './transactionSlice';

const delivery = {
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: 'Tower 2',
};

function setup() {
  localStorage.clear();
  const api = new FakeTransactionsApi();
  const { store } = makeStore({ productsApi: new FakeProductsApi(), transactionsApi: api });
  store.dispatch(startCheckout({ productId: 'p-1', quantity: 2 }));
  store.dispatch(saveDelivery(delivery));
  return { store, api };
}

describe('transactionSlice', () => {
  it('starts idle with nothing loaded', () => {
    const { store } = setup();

    expect(selectTransactionStatus(store.getState())).toBe('idle');
    expect(selectTransaction(store.getState())).toBeNull();
  });

  describe('first visit to the summary', () => {
    it('creates the transaction from the chosen product, quantity and delivery', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(makeTransaction({ id: 'tx-7' }));

      await store.dispatch(openTransaction());

      expect(api.created).toEqual([
        {
          productId: 'p-1',
          quantity: 2,
          customer: { fullName: 'Ana Perez', email: 'ana@example.com', phone: '3001234567' },
          delivery: {
            address: 'Calle 10 # 20-30',
            city: 'Bogota',
            region: 'Cundinamarca',
            notes: 'Tower 2',
          },
        },
      ]);
      expect(selectTransactionStatus(store.getState())).toBe('succeeded');
      expect(selectTransaction(store.getState())?.id).toBe('tx-7');
    });

    it('remembers the id so a refresh can pick it up again', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(makeTransaction({ id: 'tx-7' }));

      await store.dispatch(openTransaction());

      expect(store.getState().checkout.transactionId).toBe('tx-7');
    });

    it('creates only one transaction when asked twice while the first is in flight', async () => {
      const { store, api } = setup();
      let release!: () => void;
      api.gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      api.createOutcomes.push(makeTransaction());

      const first = store.dispatch(openTransaction());
      const second = store.dispatch(openTransaction());
      release();
      await Promise.all([first, second]);

      expect(api.created).toHaveLength(1);
      expect(selectTransactionStatus(store.getState())).toBe('succeeded');
    });

    it('keeps the server message and code when the order is refused', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(new ApiError(409, 'Only 1 unit left', 'STOCK_INSUFFICIENT'));

      await store.dispatch(openTransaction());

      expect(selectTransactionStatus(store.getState())).toBe('failed');
      expect(selectTransactionError(store.getState())).toEqual({
        message: 'Only 1 unit left',
        code: 'STOCK_INSUFFICIENT',
      });
      expect(store.getState().checkout.transactionId).toBeNull();
    });

    it('can try again after a failure', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(new ApiError(0, 'Could not reach the server.'), makeTransaction());

      await store.dispatch(openTransaction());
      await store.dispatch(openTransaction());

      expect(selectTransactionStatus(store.getState())).toBe('succeeded');
      expect(selectTransactionError(store.getState())).toBeNull();
    });

    it('gives a generic message for an error that is not an ApiError', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(new Error('boom'));

      await store.dispatch(openTransaction());

      expect(selectTransactionError(store.getState())).toEqual({
        message: 'Something went wrong preparing your order.',
        code: null,
      });
    });

    it('does nothing without a product or a delivery', async () => {
      localStorage.clear();
      const api = new FakeTransactionsApi();
      const { store } = makeStore({ productsApi: new FakeProductsApi(), transactionsApi: api });

      await store.dispatch(openTransaction());

      expect(api.created).toHaveLength(0);
      expect(selectTransactionStatus(store.getState())).toBe('idle');
    });
  });

  describe('coming back after a refresh', () => {
    it('reads the transaction it already created instead of creating another', async () => {
      // A fresh store holding what redux-persist would have restored: the delivery and the id.
      const { store, api } = setup();
      store.dispatch(transactionCreated('tx-7'));
      api.getOutcomes.push(makeTransaction({ id: 'tx-7' }));

      await store.dispatch(openTransaction());

      expect(api.fetched).toEqual(['tx-7']);
      expect(api.created).toHaveLength(0);
      expect(selectTransaction(store.getState())?.id).toBe('tx-7');
    });

    it('creates a fresh one when the saved id is gone', async () => {
      const { store, api } = setup();
      store.dispatch(transactionCreated('tx-old'));
      api.getOutcomes.push(new ApiError(404, 'Not found', 'TRANSACTION_NOT_FOUND'));
      api.createOutcomes.push(makeTransaction({ id: 'tx-new' }));

      await store.dispatch(openTransaction());

      expect(api.created).toHaveLength(1);
      expect(store.getState().checkout.transactionId).toBe('tx-new');
    });

    it('goes to the result when the transaction is already settled', async () => {
      const { store, api } = setup();
      store.dispatch(transactionCreated('tx-7'));
      api.getOutcomes.push(makeTransaction({ id: 'tx-7', status: 'APPROVED' }));

      await store.dispatch(openTransaction());

      expect(store.getState().checkout.step).toBe('RESULT');
    });

    it('reports a failure to read it instead of creating a duplicate', async () => {
      const { store, api } = setup();
      store.dispatch(transactionCreated('tx-7'));
      api.getOutcomes.push(new ApiError(0, 'Could not reach the server.'));

      await store.dispatch(openTransaction());

      expect(selectTransactionStatus(store.getState())).toBe('failed');
      expect(api.created).toHaveLength(0);
    });
  });

  describe('leaving the checkout', () => {
    it.each([
      ['cancelCheckout', cancelCheckout],
      ['resetCheckout', resetCheckout],
    ])('%s forgets the transaction', async (_name, action) => {
      const { store, api } = setup();
      api.createOutcomes.push(makeTransaction());
      await store.dispatch(openTransaction());

      store.dispatch(action());

      expect(selectTransaction(store.getState())).toBeNull();
      expect(selectTransactionStatus(store.getState())).toBe('idle');
      expect(store.getState().checkout.transactionId).toBeNull();
    });

    it('starting a new checkout never reuses the previous transaction', async () => {
      const { store, api } = setup();
      api.createOutcomes.push(makeTransaction());
      await store.dispatch(openTransaction());

      store.dispatch(startCheckout({ productId: 'p-2', quantity: 1 }));

      expect(store.getState().checkout.transactionId).toBeNull();
      expect(selectTransaction(store.getState())).toBeNull();
    });
  });
});
