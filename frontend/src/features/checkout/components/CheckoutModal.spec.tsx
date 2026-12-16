import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { makeStore } from '../../../app/store';
import { FakeProductsApi, makeProduct } from '../../../test-support/products';
import { cardVault } from '../card/cardVault';
import { saveDelivery, startCheckout } from '../checkoutSlice';
import { emptyDelivery } from '../delivery/deliveryValidation';
import { CheckoutModal } from './CheckoutModal';

const futureYear = String((new Date().getFullYear() + 2) % 100).padStart(2, '0');

function setup(prefill = false) {
  localStorage.clear();
  const { store } = makeStore({ productsApi: new FakeProductsApi() });
  store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
  if (prefill) {
    store.dispatch(
      saveDelivery({
        ...emptyDelivery,
        fullName: 'Ana Perez',
        city: 'Bogota',
        phone: '3001234567',
      }),
    );
    store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
  }
  render(
    <Provider store={store}>
      <CheckoutModal />
    </Provider>,
  );
  return store;
}

async function fillValid() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Card number'), '4242424242424242');
  await user.type(screen.getByLabelText('Expiry'), `12${futureYear}`);
  await user.type(screen.getByLabelText('Security code'), '123');
  await user.type(screen.getByLabelText('Name on card'), 'ANA PEREZ');
  await user.type(screen.getByLabelText('Full name'), 'Ana Perez');
  await user.type(screen.getByLabelText('Email'), 'ana@example.com');
  await user.type(screen.getByLabelText('Phone'), '3001234567');
  await user.type(screen.getByLabelText('Address'), 'Calle 10 # 20-30');
  await user.type(screen.getByLabelText('City'), 'Bogota');
  await user.type(screen.getByLabelText('Department'), 'Cundinamarca');
  return user;
}

describe('CheckoutModal', () => {
  afterEach(() => cardVault.clear());

  it('is a dialog with the card and the delivery sections', () => {
    setup();

    const dialog = screen.getByRole('dialog', { name: /card and delivery/i });
    expect(within(dialog).getByRole('group', { name: 'Card' })).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Delivery' })).toBeInTheDocument();
  });

  it('puts the cursor in the card number', () => {
    setup();

    expect(screen.getByLabelText('Card number')).toHaveFocus();
  });

  it('tells the browser what each field is so it can autofill', () => {
    setup();

    expect(screen.getByLabelText('Card number')).toHaveAttribute('autocomplete', 'cc-number');
    expect(screen.getByLabelText('Expiry')).toHaveAttribute('autocomplete', 'cc-exp');
    expect(screen.getByLabelText('Security code')).toHaveAttribute('autocomplete', 'cc-csc');
    expect(screen.getByLabelText('Phone')).toHaveAttribute('autocomplete', 'tel');
    expect(screen.getByLabelText('Card number')).toHaveAttribute('inputmode', 'numeric');
  });

  describe('masks and brand', () => {
    it('groups the card number by four and recognises VISA', async () => {
      setup();

      await userEvent.type(screen.getByLabelText('Card number'), '4242424242424242');

      expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
      expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();
    });

    it('recognises MasterCard', async () => {
      setup();

      await userEvent.type(screen.getByLabelText('Card number'), '5555');

      expect(screen.getByRole('img', { name: 'MasterCard' })).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'VISA' })).not.toBeInTheDocument();
    });

    it('shows no brand for a number it does not recognise', async () => {
      setup();

      await userEvent.type(screen.getByLabelText('Card number'), '6011');

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('formats the expiry as MM/YY and keeps the security code to three digits', async () => {
      setup();

      await userEvent.type(screen.getByLabelText('Expiry'), '1230');
      await userEvent.type(screen.getByLabelText('Security code'), '12a345');

      expect(screen.getByLabelText('Expiry')).toHaveValue('12/30');
      expect(screen.getByLabelText('Security code')).toHaveValue('123');
    });

    it('drops the slash together with the digit after it when deleting', async () => {
      setup();
      const expiry = screen.getByLabelText('Expiry');

      await userEvent.type(expiry, '1230');
      await userEvent.type(expiry, '{Backspace}{Backspace}');

      expect(expiry).toHaveValue('12');
    });
  });

  describe('validation', () => {
    it('shows a field error when leaving it wrong, tied to the field for screen readers', async () => {
      setup();
      const number = screen.getByLabelText('Card number');

      await userEvent.type(number, '4242424242424241');
      await userEvent.tab();

      expect(number).toBeInvalid();
      expect(number).toHaveAccessibleDescription('The card number is not valid');
    });

    it('does not scold a field the customer has not reached yet', () => {
      setup();

      expect(screen.queryByText(/enter the/i)).not.toBeInTheDocument();
    });

    it('on submit shows every error, moves to the first one and saves nothing', async () => {
      const store = setup();

      await userEvent.click(screen.getByRole('button', { name: /continue/i }));

      expect(screen.getByText('Enter the card number')).toBeInTheDocument();
      expect(screen.getByText('Enter the expiry date')).toBeInTheDocument();
      expect(screen.getByText('Enter the security code')).toBeInTheDocument();
      expect(screen.getByText('Enter the name on the card')).toBeInTheDocument();
      expect(screen.getByText('Enter your full name')).toBeInTheDocument();
      expect(screen.getByText('Enter the delivery address')).toBeInTheDocument();
      expect(screen.getByLabelText('Card number')).toHaveFocus();
      expect(store.getState().checkout.step).toBe('CARD_DELIVERY');
      expect(cardVault.has()).toBe(false);
    });

    it('rejects an expired card', async () => {
      setup();

      await userEvent.type(screen.getByLabelText('Expiry'), '0120');
      await userEvent.tab();

      expect(screen.getByText('The card has expired')).toBeInTheDocument();
    });

    it('clears an error as soon as the field is fixed', async () => {
      setup();
      const cvc = screen.getByLabelText('Security code');
      await userEvent.type(cvc, '1');
      await userEvent.tab();
      expect(screen.getByText('The security code has 3 digits')).toBeInTheDocument();

      await userEvent.type(cvc, '23');

      expect(screen.queryByText('The security code has 3 digits')).not.toBeInTheDocument();
    });
  });

  describe('submitting', () => {
    it('moves to the summary and keeps only the delivery data in the store', async () => {
      const store = setup();
      const user = await fillValid();

      await user.click(screen.getByRole('button', { name: /continue/i }));

      const state = store.getState().checkout;
      expect(state.step).toBe('SUMMARY');
      expect(state.delivery).toEqual({
        fullName: 'Ana Perez',
        email: 'ana@example.com',
        phone: '3001234567',
        address: 'Calle 10 # 20-30',
        city: 'Bogota',
        region: 'Cundinamarca',
        notes: '',
      });
    });

    it('holds the card only in memory: not in the store, not in browser storage', async () => {
      const store = setup();
      const user = await fillValid();

      await user.click(screen.getByRole('button', { name: /continue/i }));

      expect(cardVault.take()).toEqual({
        number: '4242424242424242',
        cvc: '123',
        expMonth: '12',
        expYear: futureYear,
        holder: 'ANA PEREZ',
      });
      const everything = JSON.stringify(store.getState()) + JSON.stringify({ ...localStorage });
      expect(everything).not.toContain('4242');
      expect(everything).not.toContain('ANA PEREZ');
    });

    it('trims the delivery text before saving it', async () => {
      const store = setup();
      const user = await fillValid();
      await user.type(screen.getByLabelText('Notes (optional)'), '  Tower 2  ');

      await user.click(screen.getByRole('button', { name: /continue/i }));

      expect(store.getState().checkout.delivery?.notes).toBe('Tower 2');
    });
  });

  describe('leaving', () => {
    it('Cancel goes back to the products and forgets the card', async () => {
      const store = setup();
      await userEvent.type(screen.getByLabelText('Card number'), '4242424242424242');

      await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

      expect(store.getState().checkout.step).toBe('PRODUCT');
      expect(cardVault.has()).toBe(false);
    });

    it('Escape does the same', async () => {
      const store = setup();

      await userEvent.keyboard('{Escape}');

      expect(store.getState().checkout.step).toBe('PRODUCT');
    });
  });

  it('restores the delivery data after a refresh but never the card', () => {
    setup(true);

    expect(screen.getByLabelText('Full name')).toHaveValue('Ana Perez');
    expect(screen.getByLabelText('City')).toHaveValue('Bogota');
    expect(screen.getByLabelText('Card number')).toHaveValue('');
    expect(screen.getByLabelText('Security code')).toHaveValue('');
  });

  it('says which product is being paid for once the list is known', () => {
    localStorage.clear();
    const { store } = makeStore({ productsApi: new FakeProductsApi() });
    store.dispatch({
      type: 'products/fetch/fulfilled',
      payload: [makeProduct({ id: 'p-1', name: 'Wireless Headphones' })],
    });
    store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));

    render(
      <Provider store={store}>
        <CheckoutModal />
      </Provider>,
    );

    expect(screen.getByText('Wireless Headphones')).toBeInTheDocument();
  });
});
