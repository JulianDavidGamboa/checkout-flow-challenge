import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../app/store';
import { ApiError } from '../../shared/api/http';
import { cardVault } from '../checkout/card/cardVault';
import {
  saveDelivery,
  showResult,
  startCheckout,
  transactionCreated,
} from '../checkout/checkoutSlice';
import { emptyDelivery } from '../checkout/delivery/deliveryValidation';
import { transactionReceived } from '../checkout/transactionSlice';
import { fakeExtra } from '../../test-support/extra';
import { FakeTransactionsApi, makeTransaction } from '../../test-support/transactions';
import { ResultStep } from './ResultStep';

function setup(
  options: {
    known?: ReturnType<typeof makeTransaction> | null;
    saved?: boolean;
    /** What the server answers, queued before rendering because the screen asks as soon as it opens. */
    answers?: Array<ReturnType<typeof makeTransaction> | Error>;
  } = {},
) {
  localStorage.clear();
  const { known = null, saved = true, answers = [] } = options;
  const transactions = new FakeTransactionsApi();
  transactions.getOutcomes.push(...answers);
  const { store } = makeStore({ ...fakeExtra(), transactionsApi: transactions });
  store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
  store.dispatch(
    saveDelivery({
      ...emptyDelivery,
      fullName: 'Ana Perez',
      address: 'Calle 10 # 20-30',
      city: 'Bogota',
      region: 'Cundinamarca',
    }),
  );
  if (saved) store.dispatch(transactionCreated('tx-1'));
  if (known) store.dispatch(transactionReceived(known));
  store.dispatch(showResult());
  render(
    <Provider store={store}>
      <ResultStep />
    </Provider>,
  );
  return { store, transactions };
}

describe('ResultStep', () => {
  afterEach(() => {
    jest.useRealTimers();
    cardVault.clear();
  });

  describe('right after paying', () => {
    it('shows the outcome it already has without asking the server again', async () => {
      const { transactions } = setup({ known: makeTransaction({ status: 'APPROVED' }) });

      expect(await screen.findByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
      expect(transactions.fetched).toHaveLength(0);
    });
  });

  describe('after a refresh (nothing in memory)', () => {
    it('reads the saved transaction and shows its outcome', async () => {
      const { transactions } = setup({ answers: [makeTransaction({ status: 'DECLINED' })] });

      expect(screen.getByRole('status')).toHaveTextContent(/loading your order/i);
      expect(await screen.findByRole('heading', { name: 'Payment declined' })).toBeInTheDocument();
      expect(transactions.fetched).toEqual(['tx-1']);
    });

    it('explains a failure to read it and lets the customer retry', async () => {
      setup({
        answers: [
          new ApiError(0, 'Could not reach the server.'),
          makeTransaction({ status: 'APPROVED' }),
        ],
      });

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
      await userEvent.click(screen.getByRole('button', { name: /try again/i }));

      expect(await screen.findByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
    });

    it('offers a way out when the order cannot be found', async () => {
      const { store } = setup({
        answers: [new ApiError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND')],
      });

      await userEvent.click(await screen.findByRole('button', { name: /back to products/i }));

      expect(store.getState().checkout.step).toBe('PRODUCT');
    });

    it('goes straight back to the products when there is nothing to show', async () => {
      const { store } = setup({ saved: false });

      await waitFor(() => expect(store.getState().checkout.step).toBe('PRODUCT'));
    });
  });

  describe('pending', () => {
    it('asks again every few seconds until the payment is settled', async () => {
      jest.useFakeTimers();
      const { transactions } = setup({ known: makeTransaction({ status: 'PENDING' }) });
      transactions.getOutcomes.push(
        makeTransaction({ status: 'PENDING' }),
        makeTransaction({ status: 'APPROVED' }),
      );

      expect(screen.getByRole('heading', { name: 'Confirming your payment' })).toBeInTheDocument();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3000);
      });
      expect(transactions.fetched).toHaveLength(1);
      expect(screen.getByRole('heading', { name: 'Confirming your payment' })).toBeInTheDocument();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(3000);
      });

      expect(screen.getByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
      const asked = transactions.fetched.length;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(30000);
      });
      expect(transactions.fetched).toHaveLength(asked);
    });

    it('gives up after a while, says so, and checks again on request', async () => {
      jest.useFakeTimers();
      const { transactions } = setup({ known: makeTransaction({ status: 'PENDING' }) });
      transactions.getOutcomes.push(makeTransaction({ status: 'PENDING' }));

      // One tick per act: React only re-arms the next poll when an act settles.
      for (let tick = 0; tick < 12; tick++) {
        await act(async () => {
          await jest.advanceTimersByTimeAsync(3000);
        });
      }

      expect(screen.getByText(/taking longer than usual/i)).toBeInTheDocument();
      const asked = transactions.fetched.length;
      expect(asked).toBeLessThanOrEqual(10);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(30000);
      });
      expect(transactions.fetched).toHaveLength(asked);

      transactions.getOutcomes.length = 0;
      transactions.getOutcomes.push(makeTransaction({ status: 'APPROVED' }));
      await act(async () => {
        screen.getByRole('button', { name: /check again/i }).click();
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
    });

    it('stops asking when the customer leaves', async () => {
      jest.useFakeTimers();
      const { transactions } = setup({ known: makeTransaction({ status: 'PENDING' }) });
      transactions.getOutcomes.push(makeTransaction({ status: 'PENDING' }));
      await act(async () => {
        screen.getByRole('button', { name: /back to products/i }).click();
      });

      await act(async () => {
        await jest.advanceTimersByTimeAsync(30000);
      });

      expect(transactions.fetched).toHaveLength(0);
    });
  });

  describe('leaving', () => {
    it('Back to products starts over and forgets the order', async () => {
      const { store } = setup({ known: makeTransaction({ status: 'APPROVED' }) });

      await userEvent.click(await screen.findByRole('button', { name: /back to products/i }));

      expect(store.getState().checkout).toMatchObject({
        step: 'PRODUCT',
        productId: null,
        transactionId: null,
      });
      expect(store.getState().transaction.data).toBeNull();
    });

    it('Try another card reopens the form for the same product with the delivery kept', async () => {
      const { store } = setup({ known: makeTransaction({ status: 'DECLINED' }) });

      await userEvent.click(await screen.findByRole('button', { name: /try another card/i }));

      expect(store.getState().checkout).toMatchObject({
        step: 'CARD_DELIVERY',
        productId: 'p-1',
        transactionId: null,
      });
      expect(store.getState().checkout.delivery?.fullName).toBe('Ana Perez');
    });

    it('returns to the products by itself after an approved payment, unless the customer stays', async () => {
      jest.useFakeTimers();
      const { store } = setup({ known: makeTransaction({ status: 'APPROVED' }) });

      await act(async () => {
        await jest.advanceTimersByTimeAsync(4000);
      });
      expect(screen.getByText(/back to the products in 6 seconds/i)).toBeInTheDocument();

      await act(async () => {
        screen.getByRole('button', { name: /stay on this page/i }).click();
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(30000);
      });

      expect(store.getState().checkout.step).toBe('RESULT');
      expect(screen.queryByText(/back to the products in/i)).not.toBeInTheDocument();
    });

    it('does go back by itself when the time runs out', async () => {
      jest.useFakeTimers();
      const { store } = setup({ known: makeTransaction({ status: 'APPROVED' }) });

      await act(async () => {
        await jest.advanceTimersByTimeAsync(10000);
      });

      expect(store.getState().checkout.step).toBe('PRODUCT');
    });

    it('never redirects on its own after a declined payment', async () => {
      jest.useFakeTimers();
      const { store } = setup({ known: makeTransaction({ status: 'DECLINED' }) });

      await act(async () => {
        await jest.advanceTimersByTimeAsync(60000);
      });

      expect(store.getState().checkout.step).toBe('RESULT');
    });
  });
});
