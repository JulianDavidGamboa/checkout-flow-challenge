import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../../app/store';
import { ApiError } from '../../../shared/api/http';
import { FakeProductsApi, makeProduct } from '../../../test-support/products';
import { FakeTransactionsApi, makeTransaction } from '../../../test-support/transactions';
import type { Transaction } from '../types';
import { cardVault } from '../card/cardVault';
import { saveDelivery, startCheckout } from '../checkoutSlice';
import { emptyDelivery } from '../delivery/deliveryValidation';
import { SummaryStep } from './SummaryStep';

function setup(...outcomes: Array<Transaction | Error>) {
  localStorage.clear();
  const api = new FakeTransactionsApi();
  api.createOutcomes.push(...outcomes);
  const { store } = makeStore({ productsApi: new FakeProductsApi(), transactionsApi: api });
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
  render(
    <StrictMode>
      <Provider store={store}>
        <SummaryStep />
      </Provider>
    </StrictMode>,
  );
  return { store, api };
}

describe('SummaryStep', () => {
  afterEach(() => cardVault.clear());

  it('tells the customer the order is being prepared, then shows the summary', async () => {
    setup(makeTransaction());

    expect(screen.getByRole('status')).toHaveTextContent(/preparing your order/i);
    await screen.findByRole('button', { name: /^pay/i });
    expect(screen.getByRole('dialog', { name: 'Order summary' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('creates exactly one transaction even though StrictMode mounts the effect twice', async () => {
    const { api } = setup(makeTransaction());

    await screen.findByRole('dialog', { name: 'Order summary' });

    expect(api.created).toHaveLength(1);
  });

  it('shows the name of the product from the catalogue', async () => {
    setup(makeTransaction());

    expect(await screen.findByText('Wireless Headphones')).toBeInTheDocument();
  });

  it('explains a failure and lets the customer try again', async () => {
    const { api } = setup(new ApiError(0, 'Could not reach the server.'), makeTransaction());

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    await screen.findByRole('button', { name: /^pay/i });
    expect(api.created).toHaveLength(2);
  });

  it.each(['STOCK_INSUFFICIENT', 'QUANTITY_LIMIT_EXCEEDED', 'PRODUCT_NOT_FOUND'])(
    'does not offer a retry that cannot work (%s), only a way back',
    async (code) => {
      const { store } = setup(new ApiError(409, 'Only 1 unit left', code));

      expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 unit left');
      expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /back to products/i }));
      expect(store.getState().checkout.step).toBe('PRODUCT');
    },
  );

  it('cancelling goes back to the products and forgets the card', async () => {
    const { store } = setup(makeTransaction());
    cardVault.put({
      number: '4242424242424242',
      cvc: '123',
      expMonth: '12',
      expYear: '30',
      holder: 'A B',
    });

    await userEvent.click(await screen.findByRole('button', { name: /cancel/i }));

    expect(store.getState().checkout.step).toBe('PRODUCT');
    expect(cardVault.has()).toBe(false);
  });
});
