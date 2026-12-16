import reducer, {
  cancelCheckout,
  editCheckout,
  initialCheckoutState,
  resetCheckout,
  saveDelivery,
  showResult,
  startCheckout,
  transactionCreated,
} from './checkoutSlice';
import type { DeliveryDraft } from './checkoutSlice';

const delivery: DeliveryDraft = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '3001234567',
  address: 'Calle 1 # 2-3',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: '',
};

describe('checkoutSlice', () => {
  it('starts on the product step with nothing selected', () => {
    expect(reducer(undefined, { type: 'unknown' })).toEqual({
      step: 'PRODUCT',
      productId: null,
      quantity: 1,
      delivery: null,
      transactionId: null,
    });
  });

  it('startCheckout stores the selection and moves to card/delivery', () => {
    const state = reducer(initialCheckoutState, startCheckout({ productId: 'p-1', quantity: 2 }));

    expect(state).toMatchObject({ step: 'CARD_DELIVERY', productId: 'p-1', quantity: 2 });
  });

  it('saveDelivery stores the draft and moves to summary', () => {
    const state = reducer(initialCheckoutState, saveDelivery(delivery));

    expect(state).toMatchObject({ step: 'SUMMARY', delivery });
  });

  it('transactionCreated keeps the transaction id', () => {
    const state = reducer(initialCheckoutState, transactionCreated('tx-1'));

    expect(state.transactionId).toBe('tx-1');
  });

  it('showResult moves to the result step', () => {
    expect(reducer(initialCheckoutState, showResult()).step).toBe('RESULT');
  });

  it('resetCheckout returns to the initial state', () => {
    const dirty = reducer(initialCheckoutState, startCheckout({ productId: 'p-1', quantity: 3 }));

    expect(reducer(dirty, resetCheckout())).toEqual(initialCheckoutState);
  });

  it('cancelCheckout goes back to the products but keeps the delivery draft', () => {
    let state = reducer(initialCheckoutState, startCheckout({ productId: 'p-1', quantity: 2 }));
    state = reducer(state, saveDelivery(delivery));
    state = reducer(state, cancelCheckout());

    expect(state.step).toBe('PRODUCT');
    expect(state.productId).toBeNull();
    expect(state.delivery).toEqual(delivery);
  });

  it('editCheckout reopens the form with the delivery kept and no transaction', () => {
    let state = reducer(initialCheckoutState, startCheckout({ productId: 'p-1', quantity: 2 }));
    state = reducer(state, saveDelivery(delivery));
    state = reducer(state, transactionCreated('tx-1'));
    state = reducer(state, editCheckout());

    expect(state).toMatchObject({
      step: 'CARD_DELIVERY',
      productId: 'p-1',
      quantity: 2,
      delivery,
      transactionId: null,
    });
  });
});
