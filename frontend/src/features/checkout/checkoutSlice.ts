import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export const CHECKOUT_STEPS = ['PRODUCT', 'CARD_DELIVERY', 'SUMMARY', 'RESULT'] as const;
export type CheckoutStep = (typeof CHECKOUT_STEPS)[number];

/** Non-sensitive delivery data. Card data must never be added to this state. */
export interface DeliveryDraft {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  notes: string;
}

export interface CheckoutState {
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  delivery: DeliveryDraft | null;
  transactionId: string | null;
}

export const initialCheckoutState: CheckoutState = {
  step: 'PRODUCT',
  productId: null,
  quantity: 1,
  delivery: null,
  transactionId: null,
};

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    startCheckout(state, action: PayloadAction<{ productId: string; quantity: number }>) {
      state.productId = action.payload.productId;
      state.quantity = action.payload.quantity;
      state.transactionId = null;
      state.step = 'CARD_DELIVERY';
    },
    saveDelivery(state, action: PayloadAction<DeliveryDraft>) {
      state.delivery = action.payload;
      state.step = 'SUMMARY';
    },
    transactionCreated(state, action: PayloadAction<string>) {
      state.transactionId = action.payload;
    },
    showResult(state) {
      state.step = 'RESULT';
    },
    /** Leaves the checkout before paying. The delivery draft stays so the customer need not retype it. */
    cancelCheckout(state) {
      state.step = 'PRODUCT';
      state.productId = null;
      state.transactionId = null;
    },
    /** Back to the card and delivery form, e.g. when a refresh lost the card. A new order is made after. */
    editCheckout(state) {
      state.step = 'CARD_DELIVERY';
      state.transactionId = null;
    },
    resetCheckout() {
      return initialCheckoutState;
    },
  },
});

export const {
  startCheckout,
  saveDelivery,
  transactionCreated,
  showResult,
  cancelCheckout,
  editCheckout,
  resetCheckout,
} = checkoutSlice.actions;

export const selectCheckoutStep = (state: { checkout: CheckoutState }): CheckoutStep =>
  state.checkout.step;

export default checkoutSlice.reducer;
