import type { ThunkExtra } from '../app/extra';
import { FakeProductsApi } from './products';
import { FakeAcceptanceApi, FakeCardTokenApi } from './payment';
import { FakeTransactionsApi } from './transactions';

/** A complete set of fakes; a test overrides only the one it scripts. */
export function fakeExtra(): ThunkExtra {
  return {
    productsApi: new FakeProductsApi(),
    transactionsApi: new FakeTransactionsApi(),
    acceptanceApi: new FakeAcceptanceApi(),
    cardTokenApi: new FakeCardTokenApi(),
  };
}
