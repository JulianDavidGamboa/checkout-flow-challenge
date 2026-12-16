import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../../app/store';
import { ApiError } from '../../../shared/api/http';
import { fakeExtra } from '../../../test-support/extra';
import { FakeAcceptanceApi, FakeCardTokenApi, cardRejected } from '../../../test-support/payment';
import { FakeProductsApi, makeProduct } from '../../../test-support/products';
import { FakeTransactionsApi, makeTransaction } from '../../../test-support/transactions';
import { cardVault } from '../card/cardVault';
import { saveDelivery, startCheckout } from '../checkoutSlice';
import { emptyDelivery } from '../delivery/deliveryValidation';
import type { AcceptanceTokens } from '../../payment/types';
import type { Transaction } from '../types';
import { SummaryStep } from './SummaryStep';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '30',
  holder: 'ANA PEREZ',
};

function setup(
  options: {
    outcomes?: Array<Transaction | Error>;
    acceptanceOutcomes?: Array<AcceptanceTokens | Error>;
    cardInVault?: boolean;
  } = {},
) {
  localStorage.clear();
  const { outcomes = [makeTransaction()], acceptanceOutcomes = [], cardInVault = true } = options;
  const transactions = new FakeTransactionsApi();
  transactions.createOutcomes.push(...outcomes);
  const acceptance = new FakeAcceptanceApi();
  acceptance.outcomes.push(...acceptanceOutcomes);
  const cardTokens = new FakeCardTokenApi();
  const { store } = makeStore({
    ...fakeExtra(),
    productsApi: new FakeProductsApi(),
    transactionsApi: transactions,
    acceptanceApi: acceptance,
    cardTokenApi: cardTokens,
  });
  store.dispatch({
    type: 'products/fetch/fulfilled',
    payload: [makeProduct({ id: 'p-1', name: 'Wireless Headphones' })],
  });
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
  if (cardInVault) cardVault.put(card);
  render(
    <StrictMode>
      <Provider store={store}>
        <SummaryStep />
      </Provider>
    </StrictMode>,
  );
  return { store, transactions, acceptance, cardTokens };
}

const ready = () => screen.findByRole('checkbox', { name: /terms and conditions/i });

async function accept() {
  await userEvent.click(await ready());
  await userEvent.click(screen.getByRole('checkbox', { name: /personal data/i }));
}

describe('SummaryStep', () => {
  afterEach(() => cardVault.clear());

  describe('opening', () => {
    it('tells the customer the order is being prepared, then shows the summary', async () => {
      setup();

      expect(screen.getByRole('status')).toHaveTextContent(/preparing your order/i);
      await screen.findByRole('button', { name: /^pay/i });
      expect(screen.getByRole('dialog', { name: 'Order summary' })).toBeInTheDocument();
      expect(screen.queryByText(/preparing your order/i)).not.toBeInTheDocument();
    });

    it('creates exactly one transaction and asks for the tokens once, even though StrictMode mounts twice', async () => {
      const { transactions, acceptance } = setup();

      await screen.findByRole('button', { name: /^pay/i });
      await ready();

      expect(transactions.created).toHaveLength(1);
      expect(acceptance.calls).toBe(1);
    });

    it('shows the name of the product from the catalogue', async () => {
      setup();

      expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument();
    });

    it('explains a failure and lets the customer try again', async () => {
      const { transactions } = setup({
        outcomes: [new ApiError(0, 'Could not reach the server.'), makeTransaction()],
      });

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
      await userEvent.click(screen.getByRole('button', { name: /try again/i }));

      await screen.findByRole('button', { name: /^pay/i });
      expect(transactions.created).toHaveLength(2);
    });

    it.each(['STOCK_INSUFFICIENT', 'QUANTITY_LIMIT_EXCEEDED', 'PRODUCT_NOT_FOUND'])(
      'does not offer a retry that cannot work (%s), only a way back',
      async (code) => {
        const { store } = setup({ outcomes: [new ApiError(409, 'Only 1 unit left', code)] });

        expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 unit left');
        expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: /back to products/i }));
        expect(store.getState().checkout.step).toBe('PRODUCT');
      },
    );

    it('cancelling goes back to the products and forgets the card', async () => {
      const { store } = setup();

      await userEvent.click(await screen.findByRole('button', { name: /cancel/i }));

      expect(store.getState().checkout.step).toBe('PRODUCT');
      expect(cardVault.has()).toBe(false);
    });
  });

  describe('consent', () => {
    it('keeps Pay disabled until both documents are accepted', async () => {
      setup();
      await ready();
      const pay = screen.getByRole('button', { name: /^pay/i });
      expect(pay).toBeDisabled();

      await userEvent.click(screen.getByRole('checkbox', { name: /terms and conditions/i }));
      expect(pay).toBeDisabled();

      await userEvent.click(screen.getByRole('checkbox', { name: /personal data/i }));
      expect(pay).toBeEnabled();
    });

    it('links the documents the server returned', async () => {
      setup();

      expect(await screen.findByRole('link', { name: /terms and conditions/i })).toHaveAttribute(
        'href',
        'https://docs.test/terms.pdf',
      );
    });

    it('says when the terms could not be loaded, keeps Pay disabled and loads them again on request', async () => {
      setup({
        acceptanceOutcomes: [
          new ApiError(502, 'Provider unavailable'),
          {
            acceptanceToken: { token: 'a', permalink: 'https://docs.test/terms.pdf' },
            personalDataAuth: { token: 'b', permalink: 'https://docs.test/data.pdf' },
          },
        ],
      });

      expect(await screen.findByText('Provider unavailable')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^pay/i })).toBeDisabled();

      await userEvent.click(screen.getByRole('button', { name: /try again/i }));

      expect(await ready()).toBeInTheDocument();
    });
  });

  describe('paying', () => {
    it('tokenizes, pays and moves to the result', async () => {
      const { store, transactions, cardTokens } = setup();
      transactions.payOutcomes.push(makeTransaction({ status: 'APPROVED' }));
      await screen.findByRole('button', { name: /^pay/i });
      await accept();

      await userEvent.click(screen.getByRole('button', { name: /^pay/i }));

      await waitFor(() => expect(store.getState().checkout.step).toBe('RESULT'));
      expect(cardTokens.cards).toEqual([card]);
      expect(transactions.paid).toHaveLength(1);
      expect(cardVault.has()).toBe(false);
    });

    it('shows progress and ignores a second click while the payment is in flight', async () => {
      const { transactions } = setup();
      let release!: () => void;
      transactions.payGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      transactions.payOutcomes.push(makeTransaction({ status: 'APPROVED' }));
      await screen.findByRole('button', { name: /^pay/i });
      await accept();

      const pay = screen.getByRole('button', { name: /^pay/i });
      await userEvent.dblClick(pay);

      expect(await screen.findByRole('button', { name: /processing/i })).toBeDisabled();
      release();
      await waitFor(() => expect(transactions.paid).toHaveLength(1));
    });

    it('shows why the payment failed and lets the customer retry with fresh tokens', async () => {
      const { transactions, acceptance } = setup();
      transactions.payOutcomes.push(
        new ApiError(502, 'The payment provider is unavailable', 'PAYMENT_PROVIDER_UNAVAILABLE'),
        makeTransaction({ status: 'APPROVED' }),
      );
      await screen.findByRole('button', { name: /^pay/i });
      await accept();

      await userEvent.click(screen.getByRole('button', { name: /^pay/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The payment provider is unavailable',
      );
      expect(acceptance.calls).toBe(2);
      expect(screen.getByRole('checkbox', { name: /terms and conditions/i })).toBeChecked();
      const pay = await screen.findByRole('button', { name: /^pay/i });
      expect(pay).toBeEnabled();

      await userEvent.click(pay);

      await waitFor(() => expect(transactions.paid).toHaveLength(2));
      expect(transactions.paid[1].input.acceptanceToken).toBe('acc_2');
    });

    it('explains a rejected card without calling the payment endpoint', async () => {
      const { transactions, cardTokens } = setup();
      cardTokens.outcomes.push(cardRejected());
      await screen.findByRole('button', { name: /^pay/i });
      await accept();

      await userEvent.click(screen.getByRole('button', { name: /^pay/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('We could not verify this card');
      expect(transactions.paid).toHaveLength(0);
    });

    it('stops offering Pay when the product can no longer be sold', async () => {
      const { transactions } = setup();
      transactions.payOutcomes.push(new ApiError(409, 'Only 0 units left', 'STOCK_INSUFFICIENT'));
      await screen.findByRole('button', { name: /^pay/i });
      await accept();

      await userEvent.click(screen.getByRole('button', { name: /^pay/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Only 0 units left');
      expect(screen.getByRole('button', { name: /^pay/i })).toBeDisabled();
    });
  });

  describe('after a refresh (the card is gone)', () => {
    it('asks for the card again instead of offering Pay', async () => {
      const { store } = setup({ cardInVault: false });

      await userEvent.click(await screen.findByRole('button', { name: /enter card again/i }));

      expect(screen.queryByRole('button', { name: /^pay/i })).not.toBeInTheDocument();
      expect(store.getState().checkout.step).toBe('CARD_DELIVERY');
      expect(store.getState().checkout.transactionId).toBeNull();
    });
  });
});
