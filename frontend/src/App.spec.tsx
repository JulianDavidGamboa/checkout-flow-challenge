import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import App from './App';
import { makeStore } from './app/store';
import { startCheckout } from './features/checkout/checkoutSlice';
import { FakeProductsApi, makeProduct } from './test-support/products';

function renderApp() {
  localStorage.clear();
  const api = new FakeProductsApi();
  api.outcomes.push([makeProduct({ id: 'p-1' })]);
  const { store } = makeStore({ productsApi: api });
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
  });

  it('moves past the product page once a checkout starts, and can go back', async () => {
    const store = renderApp();
    await userEvent.click(await screen.findByRole('button', { name: /pay with credit card/i }));

    expect(store.getState().checkout.step).toBe('CARD_DELIVERY');
    expect(screen.queryByRole('list', { name: /products/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /back to products/i }));

    expect(store.getState().checkout.step).toBe('PRODUCT');
    expect(await screen.findByRole('list', { name: /products/i })).toBeInTheDocument();
  });

  it('restores a checkout already in progress', () => {
    localStorage.clear();
    const { store } = makeStore({ productsApi: new FakeProductsApi() });
    store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));

    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );

    expect(screen.getByRole('button', { name: /back to products/i })).toBeInTheDocument();
  });
});
