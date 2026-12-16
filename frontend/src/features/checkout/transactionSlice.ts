import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { ThunkExtra } from '../../app/extra';
import { ApiError } from '../../shared/api/http';
import { toFailure } from '../../shared/api/failure';
import type { Failure } from '../../shared/api/failure';
import {
  cancelCheckout,
  editCheckout,
  resetCheckout,
  showResult,
  startCheckout,
  transactionCreated,
} from './checkoutSlice';
import type { CheckoutState } from './checkoutSlice';
import type { Transaction } from './types';

/** `code` is the server's error code (such as STOCK_INSUFFICIENT) so the screen can word its next step. */
export type TransactionFailure = Failure;

export interface TransactionState {
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  data: Transaction | null;
  error: TransactionFailure | null;
}

const initialState: TransactionState = { status: 'idle', data: null, error: null };

interface StateShape {
  checkout: CheckoutState;
  transaction: TransactionState;
}

const GENERIC: TransactionFailure = {
  message: 'Something went wrong preparing your order.',
  code: null,
};

/**
 * Prepares the summary. Resumes the transaction a refresh left behind, or creates one so the
 * server, not the browser, decides the amounts. Never aborted: cancelling a POST in flight
 * could leave an order the customer never sees.
 */
export const openTransaction = createAsyncThunk<
  Transaction,
  void,
  { state: StateShape; extra: ThunkExtra; rejectValue: TransactionFailure }
>(
  'transaction/open',
  async (_arg, { getState, dispatch, extra, rejectWithValue }) => {
    const { transactionId, productId, quantity, delivery } = getState().checkout;

    if (transactionId) {
      try {
        const existing = await extra.transactionsApi.get(transactionId);
        if (existing.status !== 'PENDING') dispatch(showResult());
        return existing;
      } catch (error) {
        // Only a vanished transaction is replaced; any other failure must not create a duplicate.
        if (!(error instanceof ApiError && error.status === 404))
          return rejectWithValue(describe(error));
      }
    }

    if (!productId || !delivery) return rejectWithValue(GENERIC);
    try {
      const created = await extra.transactionsApi.create({
        productId,
        quantity,
        customer: { fullName: delivery.fullName, email: delivery.email, phone: delivery.phone },
        delivery: {
          address: delivery.address,
          city: delivery.city,
          region: delivery.region,
          notes: delivery.notes,
        },
      });
      dispatch(transactionCreated(created.id));
      return created;
    } catch (error) {
      return rejectWithValue(describe(error));
    }
  },
  {
    // A second request while one is in flight (React StrictMode mounts effects twice) is dropped.
    condition: (_arg, { getState }) => {
      const { checkout, transaction } = getState();
      if (transaction.status === 'loading') return false;
      return Boolean(checkout.transactionId) || Boolean(checkout.productId && checkout.delivery);
    },
  },
);

/**
 * Reads the saved transaction again: after a refresh, or while a payment is still being confirmed.
 * Keeps what the screen already shows if the read fails.
 */
export const refreshTransaction = createAsyncThunk<
  Transaction,
  void,
  { state: StateShape; extra: ThunkExtra; rejectValue: TransactionFailure }
>(
  'transaction/refresh',
  async (_arg, { getState, extra, rejectWithValue }) => {
    const { transactionId } = getState().checkout;
    if (!transactionId) return rejectWithValue(GENERIC);
    try {
      return await extra.transactionsApi.get(transactionId);
    } catch (error) {
      return rejectWithValue(describe(error));
    }
  },
  {
    condition: (_arg, { getState }) => {
      const { checkout, transaction } = getState();
      return Boolean(checkout.transactionId) && transaction.status !== 'loading';
    },
  },
);

function describe(error: unknown): TransactionFailure {
  return toFailure(error, GENERIC);
}

const transactionSlice = createSlice({
  name: 'transaction',
  initialState,
  reducers: {
    /** The server's latest word on this transaction, such as the answer to a payment. */
    transactionReceived(state, action: PayloadAction<Transaction>) {
      state.status = 'succeeded';
      state.data = action.payload;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(openTransaction.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(openTransaction.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(openTransaction.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? GENERIC;
      })
      .addCase(refreshTransaction.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(refreshTransaction.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(refreshTransaction.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? GENERIC;
      })
      .addCase(cancelCheckout, () => initialState)
      .addCase(resetCheckout, () => initialState)
      .addCase(editCheckout, () => initialState)
      .addCase(startCheckout, () => initialState);
  },
});

export const { transactionReceived } = transactionSlice.actions;

export const selectTransaction = (state: { transaction: TransactionState }) =>
  state.transaction.data;
export const selectTransactionStatus = (state: { transaction: TransactionState }) =>
  state.transaction.status;
export const selectTransactionError = (state: { transaction: TransactionState }) =>
  state.transaction.error;

export default transactionSlice.reducer;
