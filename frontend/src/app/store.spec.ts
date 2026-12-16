import type { Persistor } from 'redux-persist';
import { makeStore } from './store';
import { saveDelivery, startCheckout } from '../features/checkout/checkoutSlice';

function waitForBootstrap(persistor: Persistor): Promise<void> {
  return new Promise((resolve) => {
    if (persistor.getState().bootstrapped) {
      resolve();
      return;
    }
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) {
        unsubscribe();
        resolve();
      }
    });
  });
}

describe('store persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('restores checkout progress after a reload', async () => {
    const first = makeStore();
    await waitForBootstrap(first.persistor);
    first.store.dispatch(startCheckout({ productId: 'p-1', quantity: 2 }));
    await first.persistor.flush();

    const second = makeStore();
    await waitForBootstrap(second.persistor);

    expect(second.store.getState().checkout).toMatchObject({
      step: 'CARD_DELIVERY',
      productId: 'p-1',
      quantity: 2,
    });
  });

  it('never writes card-like fields to storage', async () => {
    const { store, persistor } = makeStore();
    await waitForBootstrap(persistor);
    store.dispatch(
      saveDelivery({
        fullName: 'Ada',
        email: 'a@b.co',
        phone: '3001234567',
        address: 'x',
        city: 'y',
        region: 'z',
        notes: '',
      }),
    );
    await persistor.flush();

    const raw = localStorage.getItem('persist:checkout') ?? '';
    expect(raw).toContain('"step"');
    expect(raw).not.toMatch(/cvc|cardNumber|pan/i);
  });
});
