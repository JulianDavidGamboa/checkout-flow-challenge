import { makeStore } from '../../app/store';
import { ApiError } from '../../shared/api/http';
import { cardVault } from '../checkout/card/cardVault';
import {
  cancelCheckout,
  editCheckout,
  resetCheckout,
  saveDelivery,
  startCheckout,
} from '../checkout/checkoutSlice';
import { emptyDelivery } from '../checkout/delivery/deliveryValidation';
import { openTransaction } from '../checkout/transactionSlice';
import { FakeProductsApi } from '../../test-support/products';
import {
  cardRejected,
  FakeAcceptanceApi,
  FakeCardTokenApi,
  makeAcceptance,
} from '../../test-support/payment';
import { FakeTransactionsApi, makeTransaction } from '../../test-support/transactions';
import {
  acceptPersonalData,
  acceptTerms,
  fetchAcceptance,
  selectAcceptance,
  selectAccepted,
  selectAttempt,
  submitPayment,
} from './paymentSlice';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '30',
  holder: 'ANA PEREZ',
};

async function setup({ cardInVault = true, accepted = true } = {}) {
  localStorage.clear();
  const transactions = new FakeTransactionsApi();
  const acceptance = new FakeAcceptanceApi();
  const cardTokens = new FakeCardTokenApi();
  const { store } = makeStore({
    productsApi: new FakeProductsApi(),
    transactionsApi: transactions,
    acceptanceApi: acceptance,
    cardTokenApi: cardTokens,
  });
  transactions.createOutcomes.push(makeTransaction({ id: 'tx-1' }));
  store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
  store.dispatch(saveDelivery({ ...emptyDelivery, fullName: 'Ana Perez' }));
  await store.dispatch(openTransaction());
  await store.dispatch(fetchAcceptance());
  if (accepted) {
    store.dispatch(acceptTerms(true));
    store.dispatch(acceptPersonalData(true));
  }
  if (cardInVault) cardVault.put(card);
  return { store, transactions, acceptance, cardTokens };
}

describe('paymentSlice', () => {
  afterEach(() => cardVault.clear());

  describe('acceptance', () => {
    it('starts idle with nothing accepted', () => {
      const { store } = makeStore(); // real clients are built but never called here
      expect(selectAcceptance(store.getState())).toEqual({
        status: 'idle',
        tokens: null,
        error: null,
      });
      expect(selectAccepted(store.getState())).toEqual({ terms: false, personalData: false });
    });

    it('loads the pair of tokens and documents', async () => {
      const { store, acceptance } = await setup({ accepted: false });
      acceptance.outcomes.length = 0;

      const state = selectAcceptance(store.getState());

      expect(state.status).toBe('ready');
      expect(state.tokens?.acceptanceToken.token).toBe('acc_1');
    });

    it('reports a failure to load and can load again', async () => {
      const { store, acceptance } = await setup({ accepted: false });
      acceptance.outcomes.push(new ApiError(502, 'Provider down'), makeAcceptance(9));

      await store.dispatch(fetchAcceptance());
      expect(selectAcceptance(store.getState())).toMatchObject({
        status: 'failed',
        error: 'Provider down',
      });

      await store.dispatch(fetchAcceptance());
      expect(selectAcceptance(store.getState()).tokens?.acceptanceToken.token).toBe('acc_9');
    });

    it('words an unexpected failure to load, without leaking its details', async () => {
      const { store, acceptance } = await setup({ accepted: false });
      acceptance.outcomes.push(new TypeError('Failed to fetch https://internal.example/secret'));

      await store.dispatch(fetchAcceptance());

      expect(selectAcceptance(store.getState())).toMatchObject({
        status: 'failed',
        error: 'Could not load the terms to accept.',
      });
    });

    it('records each acceptance on its own', async () => {
      const { store } = await setup({ accepted: false });

      store.dispatch(acceptTerms(true));
      expect(selectAccepted(store.getState())).toEqual({ terms: true, personalData: false });
      store.dispatch(acceptPersonalData(true));
      store.dispatch(acceptTerms(false));

      expect(selectAccepted(store.getState())).toEqual({ terms: false, personalData: true });
    });
  });

  describe('paying', () => {
    it('tokenizes the card in the vault, pays with all three tokens and goes to the result', async () => {
      const { store, transactions, cardTokens } = await setup();
      cardTokens.outcomes.push('tok_abc');
      transactions.payOutcomes.push(makeTransaction({ id: 'tx-1', status: 'APPROVED' }));

      await store.dispatch(submitPayment());

      expect(cardTokens.cards).toEqual([card]);
      expect(transactions.paid).toEqual([
        {
          id: 'tx-1',
          input: {
            cardToken: 'tok_abc',
            acceptanceToken: 'acc_1',
            personalDataAuthToken: 'pda_1',
            installments: 1,
          },
        },
      ]);
      expect(store.getState().checkout.step).toBe('RESULT');
      expect(store.getState().transaction.data?.status).toBe('APPROVED');
    });

    it.each(['DECLINED', 'ERROR', 'PENDING'] as const)(
      'also shows the result when the answer is %s',
      async (status) => {
        const { store, transactions } = await setup();
        transactions.payOutcomes.push(makeTransaction({ id: 'tx-1', status }));

        await store.dispatch(submitPayment());

        expect(store.getState().checkout.step).toBe('RESULT');
        expect(store.getState().transaction.data?.status).toBe(status);
      },
    );

    it('forgets the card once the payment is settled', async () => {
      const { store, transactions } = await setup();
      transactions.payOutcomes.push(makeTransaction({ id: 'tx-1', status: 'APPROVED' }));

      await store.dispatch(submitPayment());

      expect(cardVault.has()).toBe(false);
    });

    it('never puts the card or its token in the store', async () => {
      const { store, transactions, cardTokens } = await setup();
      cardTokens.outcomes.push('tok_secret_token');
      transactions.payOutcomes.push(makeTransaction({ id: 'tx-1', status: 'APPROVED' }));

      await store.dispatch(submitPayment());

      const everything = JSON.stringify(store.getState()) + JSON.stringify({ ...localStorage });
      expect(everything).not.toContain('4242424242424242');
      expect(everything).not.toContain('tok_secret_token');
      expect(everything).not.toContain('ANA PEREZ');
    });

    it('sends one payment however many times Pay is pressed while it is in flight', async () => {
      const { store, transactions } = await setup();
      let release!: () => void;
      transactions.payGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      transactions.payOutcomes.push(makeTransaction({ id: 'tx-1', status: 'APPROVED' }));

      const first = store.dispatch(submitPayment());
      const second = store.dispatch(submitPayment());
      const third = store.dispatch(submitPayment());
      expect(selectAttempt(store.getState()).status).toBe('paying');
      release();
      await Promise.all([first, second, third]);

      expect(transactions.paid).toHaveLength(1);
    });
  });

  describe('when the card cannot be tokenized', () => {
    it('shows the reason, does not call the payment endpoint and keeps the card for another go', async () => {
      const { store, transactions, cardTokens, acceptance } = await setup();
      cardTokens.outcomes.push(cardRejected());

      await store.dispatch(submitPayment());

      expect(selectAttempt(store.getState())).toEqual({
        status: 'failed',
        error: {
          message: 'We could not verify this card. Check the details and try again.',
          code: 'CARD_REJECTED',
        },
      });
      expect(transactions.paid).toHaveLength(0);
      expect(cardVault.has()).toBe(true);
      expect(store.getState().checkout.step).toBe('SUMMARY');
      expect(acceptance.calls).toBe(1); // the tokens were not spent, so they are not refreshed
    });
  });

  describe('when the payment call fails', () => {
    it('keeps the card, shows the reason and goes back to the summary', async () => {
      const { store, transactions } = await setup();
      transactions.payOutcomes.push(
        new ApiError(502, 'Provider unavailable', 'PAYMENT_PROVIDER_UNAVAILABLE'),
      );

      await store.dispatch(submitPayment());

      expect(selectAttempt(store.getState())).toEqual({
        status: 'failed',
        error: { message: 'Provider unavailable', code: 'PAYMENT_PROVIDER_UNAVAILABLE' },
      });
      expect(cardVault.has()).toBe(true);
      expect(store.getState().checkout.step).toBe('SUMMARY');
    });

    it('fetches a fresh pair of tokens (they are single use) and keeps what the customer accepted', async () => {
      const { store, transactions, acceptance } = await setup();
      transactions.payOutcomes.push(new ApiError(422, 'Token already used', 'PAYMENT_REJECTED'));

      await store.dispatch(submitPayment());
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(acceptance.calls).toBe(2);
      expect(selectAcceptance(store.getState()).tokens?.acceptanceToken.token).toBe('acc_2');
      expect(selectAccepted(store.getState())).toEqual({ terms: true, personalData: true });
    });

    it('a retry uses the new tokens and a new card token, and can succeed', async () => {
      const { store, transactions, cardTokens } = await setup();
      transactions.payOutcomes.push(
        new ApiError(502, 'Provider unavailable'),
        makeTransaction({ id: 'tx-1', status: 'APPROVED' }),
      );
      await store.dispatch(submitPayment());
      await new Promise((resolve) => setTimeout(resolve, 0));

      await store.dispatch(submitPayment());

      expect(transactions.paid).toHaveLength(2);
      expect(transactions.paid[1].input.acceptanceToken).toBe('acc_2');
      expect(cardTokens.cards).toHaveLength(2);
      expect(store.getState().checkout.step).toBe('RESULT');
      expect(selectAttempt(store.getState())).toEqual({ status: 'idle', error: null });
    });

    it('gives a generic message for an unexpected error', async () => {
      const { store, transactions } = await setup();
      transactions.payOutcomes.push(new Error('boom'));

      await store.dispatch(submitPayment());

      expect(selectAttempt(store.getState()).error).toEqual({
        message: 'Something went wrong with the payment. Try again: you will not be charged twice.',
        code: null,
      });
    });
  });

  describe('when the card token call breaks in an unexpected way', () => {
    it('shows a generic message, pays nothing and keeps the card', async () => {
      const { store, cardTokens, transactions } = await setup();
      cardTokens.outcomes.push(new TypeError('Failed to fetch'));

      await store.dispatch(submitPayment());

      expect(selectAttempt(store.getState())).toMatchObject({
        status: 'failed',
        error: { message: expect.stringMatching(/something went wrong/i) },
      });
      expect(transactions.paid).toHaveLength(0);
      expect(cardVault.has()).toBe(true);
    });
  });

  describe('refusing to start', () => {
    it.each([
      ['there is no card in memory (it is lost on refresh)', { cardInVault: false }],
      ['the documents were not accepted', { accepted: false }],
    ])('does nothing when %s', async (_name, options) => {
      const { store, transactions, cardTokens } = await setup(options);

      await store.dispatch(submitPayment());

      expect(cardTokens.cards).toHaveLength(0);
      expect(transactions.paid).toHaveLength(0);
      expect(selectAttempt(store.getState()).status).toBe('idle');
    });

    it('does nothing while the tokens are not loaded', async () => {
      const { store, acceptance, transactions } = await setup();
      acceptance.outcomes.push(new ApiError(502, 'down'));
      await store.dispatch(fetchAcceptance());

      await store.dispatch(submitPayment());

      expect(transactions.paid).toHaveLength(0);
    });
  });

  describe('leaving or restarting', () => {
    it.each([
      ['cancelCheckout', cancelCheckout],
      ['resetCheckout', resetCheckout],
      ['editCheckout', editCheckout],
    ])('%s clears acceptance, ticks and the attempt', async (_name, action) => {
      const { store, transactions } = await setup();
      transactions.payOutcomes.push(new ApiError(502, 'down'));
      await store.dispatch(submitPayment());

      store.dispatch(action());

      expect(selectAcceptance(store.getState())).toEqual({
        status: 'idle',
        tokens: null,
        error: null,
      });
      expect(selectAccepted(store.getState())).toEqual({ terms: false, personalData: false });
      expect(selectAttempt(store.getState())).toEqual({ status: 'idle', error: null });
    });
  });
});
