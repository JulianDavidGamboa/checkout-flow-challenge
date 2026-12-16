import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../app/store';
import { ApiError } from '../../shared/api/http';
import { FakeProductsApi, makeProduct } from '../../test-support/products';
import { ProductsPage } from './ProductsPage';

function renderPage(api: FakeProductsApi) {
  localStorage.clear();
  const { store } = makeStore({ productsApi: api });
  render(
    <Provider store={store}>
      <ProductsPage />
    </Provider>,
  );
  return store;
}

const three = () => [
  makeProduct({ id: 'a', name: 'Wireless Headphones' }),
  makeProduct({ id: 'b', name: 'Mechanical Keyboard', stock: 1 }),
  makeProduct({ id: 'c', name: 'Webcam 1080p', stock: 0 }),
];

describe('ProductsPage', () => {
  it('says what is sold before anything loads', () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three());

    renderPage(api);

    expect(screen.getByRole('heading', { level: 1, name: /desk gear/i })).toBeInTheDocument();
  });

  it('shows a loading state, announced to assistive technology, then the products', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three());

    renderPage(api);

    expect(screen.getByRole('status')).toHaveTextContent(/loading products/i);
    expect(await screen.findByRole('heading', { name: 'Mechanical Keyboard' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('lists every product as a list item', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three());

    renderPage(api);

    const list = await screen.findByRole('list', { name: /products/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });

  it('asks the server once on mount', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three());

    renderPage(api);
    await screen.findByRole('list', { name: /products/i });

    expect(api.calls).toBe(1);
  });

  it('starts the checkout of the chosen product', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three());
    const store = renderPage(api);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Pay with credit card: Mechanical Keyboard' }),
    );

    expect(store.getState().checkout).toMatchObject({
      step: 'CARD_DELIVERY',
      productId: 'b',
      quantity: 1,
    });
  });

  it('shows what went wrong and lets the customer try again', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(new ApiError(0, 'Could not reach the server.'), three());

    renderPage(api);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('heading', { name: 'Webcam 1080p' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says so when there is nothing to sell', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push([]);

    renderPage(api);

    expect(await screen.findByText(/no products available/i)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: /products/i })).not.toBeInTheDocument();
  });

  it('keeps showing the products when a refresh fails, with the error above them', async () => {
    const api = new FakeProductsApi();
    api.outcomes.push(three(), new ApiError(500, 'Server error'));
    const store = renderPage(api);
    await screen.findByRole('list', { name: /products/i });

    const { fetchProducts } = await import('./productsSlice');
    await store.dispatch(fetchProducts());

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
    expect(screen.getByRole('list', { name: /products/i })).toBeInTheDocument();
  });
});
