import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { ThunkExtra } from '../../app/extra';
import { toFailure } from '../../shared/api/failure';
import type { Failure } from '../../shared/api/failure';
import { ApiError } from '../../shared/api/http';
import { cardVault } from '../checkout/card/cardVault';
import {
  cancelCheckout,
  editCheckout,
  resetCheckout,
  showResult,
  startCheckout,
} from '../checkout/checkoutSlice';
import { transactionReceived } from '../checkout/transactionSlice';
import type { TransactionState } from '../checkout/transactionSlice';
import type { AcceptanceTokens } from './types';

export interface PaymentState {
  acceptance: {
    status: 'idle' | 'loading' | 'ready' | 'failed';
    tokens: AcceptanceTokens | null;
    error: string | null;
  };
  accepted: { terms: boolean; personalData: boolean };
  attempt: { status: 'idle' | 'paying' | 'failed'; error: Failure | null };
}

const initialState: PaymentState = {
  acceptance: { status: 'idle', tokens: null, error: null },
  accepted: { terms: false, personalData: false },
  attempt: { status: 'idle', error: null },
};

interface StateShape {
  transaction: TransactionState;
  payment: PaymentState;
}

const GENERIC: Failure = {
  message: 'Something went wrong with the payment. Try again: you will not be charged twice.',
  code: null,
};

/** Tokens are single use, so this runs for every payment attempt. */
export const fetchAcceptance = createAsyncThunk<
  AcceptanceTokens,
  void,
  { state: { payment: PaymentState }; extra: ThunkExtra; rejectValue: string }
>(
  'payment/acceptance',
  async (_arg, { extra, rejectWithValue }) => {
    try {
      return await extra.acceptanceApi.get();
    } catch (error) {
      return rejectWithValue(
        error instanceof ApiError ? error.message : 'Could not load the terms to accept.',
      );
    }
  },
  {
    // StrictMode mounts twice; one pair of tokens per attempt is enough.
    condition: (_arg, { getState }) => getState().payment.acceptance.status !== 'loading',
  },
);

/**
 * Tokenizes the card from the vault in the browser, then pays. The card stays in the vault until
 * the payment settles, because a retryable failure needs a new card token.
 */
export const submitPayment = createAsyncThunk<
  void,
  void,
  { state: StateShape; extra: ThunkExtra; rejectValue: Failure }
>(
  'payment/submit',
  async (_arg, { getState, dispatch, extra, rejectWithValue }) => {
    const { transaction, payment } = getState();
    const card = cardVault.peek();
    const tokens = payment.acceptance.tokens;
    if (!card || !tokens || !transaction.data) return rejectWithValue(GENERIC);

    let cardToken: string;
    try {
      cardToken = await extra.cardTokenApi.tokenize(card);
    } catch (error) {
      // Nothing was spent yet: the acceptance tokens stay valid.
      return rejectWithValue(toFailure(error, GENERIC));
    }

    try {
      const paid = await extra.transactionsApi.pay(transaction.data.id, {
        cardToken,
        acceptanceToken: tokens.acceptanceToken.token,
        personalDataAuthToken: tokens.personalDataAuth.token,
        installments: 1,
      });
      cardVault.clear();
      dispatch(transactionReceived(paid));
      dispatch(showResult());
    } catch (error) {
      // The pair may now be spent: take a new one so the next attempt can use it.
      await dispatch(fetchAcceptance());
      return rejectWithValue(toFailure(error, GENERIC));
    }
  },
  {
    // A second press while one payment is in flight must never start another.
    condition: (_arg, { getState }) => {
      const { transaction, payment } = getState();
      return (
        payment.attempt.status !== 'paying' &&
        payment.acceptance.status === 'ready' &&
        payment.accepted.terms &&
        payment.accepted.personalData &&
        transaction.data?.status === 'PENDING' &&
        cardVault.has()
      );
    },
  },
);

const paymentSlice = createSlice({
  name: 'payment',
  initialState,
  reducers: {
    acceptTerms(state, action: PayloadAction<boolean>) {
      state.accepted.terms = action.payload;
    },
    acceptPersonalData(state, action: PayloadAction<boolean>) {
      state.accepted.personalData = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAcceptance.pending, (state) => {
        state.acceptance.status = 'loading';
        state.acceptance.error = null;
      })
      .addCase(fetchAcceptance.fulfilled, (state, action) => {
        state.acceptance = { status: 'ready', tokens: action.payload, error: null };
      })
      .addCase(fetchAcceptance.rejected, (state, action) => {
        state.acceptance = {
          status: 'failed',
          tokens: null,
          error: action.payload ?? 'Could not load the terms to accept.',
        };
      })
      .addCase(submitPayment.pending, (state) => {
        state.attempt = { status: 'paying', error: null };
      })
      .addCase(submitPayment.fulfilled, (state) => {
        state.attempt = { status: 'idle', error: null };
      })
      .addCase(submitPayment.rejected, (state, action) => {
        state.attempt = { status: 'failed', error: action.payload ?? GENERIC };
      })
      .addCase(cancelCheckout, () => initialState)
      .addCase(resetCheckout, () => initialState)
      .addCase(editCheckout, () => initialState)
      .addCase(startCheckout, () => initialState);
  },
});

export const { acceptTerms, acceptPersonalData } = paymentSlice.actions;

type Root = { payment: PaymentState };
export const selectAcceptance = (state: Root) => state.payment.acceptance;
export const selectAccepted = (state: Root) => state.payment.accepted;
export const selectAttempt = (state: Root) => state.payment.attempt;

export default paymentSlice.reducer;
