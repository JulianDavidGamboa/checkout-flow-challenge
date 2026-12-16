import { configureStore } from '@reduxjs/toolkit';
import { ApiError } from '../../shared/api/http';
import { FakeProductsApi, makeProduct } from '../../test-support/products';
import { FakeTransactionsApi } from '../../test-support/transactions';
import productsReducer, {
  fetchProducts,
  selectProducts,
  selectProductsError,
  selectProductsStatus,
} from './productsSlice';

function setup(api = new FakeProductsApi()) {
  const store = configureStore({
    reducer: { products: productsReducer },
    middleware: (getDefault) =>
      getDefault({
        thunk: { extraArgument: { productsApi: api, transactionsApi: new FakeTransactionsApi() } },
      }),
  });
  return { store, api };
}

describe('productsSlice', () => {
  it('starts idle and empty', () => {
    const { store } = setup();

    const state = store.getState();

    expect(selectProductsStatus(state)).toBe('idle');
    expect(selectProducts(state)).toEqual([]);
    expect(selectProductsError(state)).toBeNull();
  });

  it('loads the products', async () => {
    const { store, api } = setup();
    api.outcomes.push([makeProduct(), makeProduct({ id: 'b' })]);

    const pending = store.dispatch(fetchProducts());
    expect(selectProductsStatus(store.getState())).toBe('loading');
    await pending;

    expect(selectProductsStatus(store.getState())).toBe('succeeded');
    expect(selectProducts(store.getState())).toHaveLength(2);
  });

  it('records a readable error when loading fails', async () => {
    const { store, api } = setup();
    api.outcomes.push(new ApiError(0, 'Could not reach the server.'));

    await store.dispatch(fetchProducts());

    expect(selectProductsStatus(store.getState())).toBe('failed');
    expect(selectProductsError(store.getState())).toBe('Could not reach the server.');
  });

  it('falls back to a generic message for an unexpected failure', async () => {
    const { store, api } = setup();
    api.outcomes.push(new Error('boom'));

    await store.dispatch(fetchProducts());

    expect(selectProductsError(store.getState())).toBe(
      'Something went wrong loading the products.',
    );
  });

  it('keeps the products on screen while refreshing, and swaps in the fresh stock', async () => {
    const { store, api } = setup();
    api.outcomes.push([makeProduct({ stock: 3 })], [makeProduct({ stock: 1 })]);
    await store.dispatch(fetchProducts());

    const refresh = store.dispatch(fetchProducts());

    expect(selectProductsStatus(store.getState())).toBe('loading');
    expect(selectProducts(store.getState())[0].stock).toBe(3);
    await refresh;
    expect(selectProducts(store.getState())[0].stock).toBe(1);
  });

  it('keeps the old products and shows the error when a refresh fails', async () => {
    const { store, api } = setup();
    api.outcomes.push([makeProduct()], new ApiError(500, 'Server error'));
    await store.dispatch(fetchProducts());

    await store.dispatch(fetchProducts());

    expect(selectProductsStatus(store.getState())).toBe('failed');
    expect(selectProducts(store.getState())).toHaveLength(1);
  });

  it('clears a previous error when the next load succeeds', async () => {
    const { store, api } = setup();
    api.outcomes.push(new ApiError(500, 'Server error'), [makeProduct()]);
    await store.dispatch(fetchProducts());

    await store.dispatch(fetchProducts());

    expect(selectProductsError(store.getState())).toBeNull();
  });

  it('ignores an aborted request: no error, still loading for the replacement', async () => {
    const { store, api } = setup();
    api.outcomes.push(new DOMException('Aborted', 'AbortError'));

    await store.dispatch(fetchProducts());

    expect(selectProductsStatus(store.getState())).toBe('loading');
    expect(selectProductsError(store.getState())).toBeNull();
  });

  it('hands the abort signal to the api so the request can be cancelled', async () => {
    const { store, api } = setup();
    api.outcomes.push([]);

    await store.dispatch(fetchProducts());

    expect(api.signals[0]).toBeInstanceOf(AbortSignal);
  });
});
