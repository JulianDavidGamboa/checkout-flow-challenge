import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import App from './App';
import { makeStore } from './app/store';
import { saveDelivery, startCheckout } from './features/checkout/checkoutSlice';
import { transactionReceived } from './features/checkout/transactionSlice';
import { emptyDelivery } from './features/checkout/delivery/deliveryValidation';
import { fakeExtra } from './test-support/extra';
import { FakeProductsApi, makeProduct } from './test-support/products';
import { FakeTransactionsApi, makeTransaction } from './test-support/transactions';

function renderApp(prepare: (store: ReturnType<typeof makeStore>['store']) => void = () => {}) {
  localStorage.clear();
  const api = new FakeProductsApi();
  api.outcomes.push([makeProduct({ id: 'p-1' })]);
  const transactions = new FakeTransactionsApi();
  transactions.createOutcomes.push(makeTransaction());
  const { store } = makeStore({ ...fakeExtra(), productsApi: api, transactionsApi: transactions });
  prepare(store);
  render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
  return store;
}

describe('App', () => {
  it('starts on the product page', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Wireless Headphones' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the card and delivery modal over the products', async () => {
    const store = renderApp();

    await userEvent.click(await screen.findByRole('button', { name: /pay with credit card/i }));

    expect(store.getState().checkout.step).toBe('CARD_DELIVERY');
    expect(screen.getByRole('dialog', { name: /card and delivery/i })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /products/i })).toBeInTheDocument();
  });

  it('keeps the page behind the modal out of reach of keyboard and screen readers', async () => {
    renderApp();

    await userEvent.click(await screen.findByRole('button', { name: /pay with credit card/i }));

    expect(screen.getByRole('main')).toHaveAttribute('inert');
  });

  it('closes the modal and gives the page back when the customer cancels', async () => {
    const store = renderApp();
    await userEvent.click(await screen.findByRole('button', { name: /pay with credit card/i }));

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(store.getState().checkout.step).toBe('PRODUCT');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
  });

  it('reopens the modal for a checkout that was in progress', async () => {
    renderApp((store) => store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 })));

    expect(screen.getByRole('dialog', { name: /card and delivery/i })).toBeInTheDocument();
    expect(await screen.findByText('Wireless Headphones', { selector: 'p' })).toBeInTheDocument();
  });

  it('shows the order summary over the products once the delivery is saved', async () => {
    renderApp((s) => {
      s.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
      s.dispatch(saveDelivery({ ...emptyDelivery, fullName: 'Ana Perez' }));
    });

    await screen.findByRole('button', { name: /^pay/i });
    expect(screen.getByRole('dialog', { name: 'Order summary' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('inert');
  });

  it('can leave the summary and go back to the products', async () => {
    const store = renderApp((s) => {
      s.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
      s.dispatch(saveDelivery({ ...emptyDelivery, fullName: 'Ana Perez' }));
    });

    await userEvent.click(await screen.findByRole('button', { name: /cancel/i }));

    expect(store.getState().checkout.step).toBe('PRODUCT');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('list', { name: /products/i })).toBeInTheDocument();
  });

  it('sends a result with nothing to show back to the products', async () => {
    const store = renderApp((s) => {
      s.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
      s.dispatch({ type: 'checkout/showResult' });
    });

    await waitFor(() => expect(store.getState().checkout.step).toBe('PRODUCT'));
    expect(await screen.findByRole('list', { name: /products/i })).toBeInTheDocument();
  });

  it('shows the status the server gave once the payment is settled', async () => {
    renderApp((s) => {
      s.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
      s.dispatch(transactionReceived(makeTransaction({ status: 'APPROVED' })));
      s.dispatch({ type: 'checkout/showResult' });
    });

    expect(screen.getByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
  });
});
