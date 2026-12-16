import type { TransactionsApi } from '../features/checkout/api/transactionsApi';
import type { ProductsApi } from '../features/products/api/productsApi';

/** What thunks may depend on. Injected by makeStore so tests can swap the network for a fake. */
export interface ThunkExtra {
  productsApi: ProductsApi;
  transactionsApi: TransactionsApi;
}
