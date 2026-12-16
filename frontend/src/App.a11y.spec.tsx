import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Provider } from 'react-redux';
import App from './App';
import { makeStore } from './app/store';
import { cardVault } from './features/checkout/card/cardVault';
import { saveDelivery, showResult, startCheckout } from './features/checkout/checkoutSlice';
import { emptyDelivery } from './features/checkout/delivery/deliveryValidation';
import { transactionReceived } from './features/checkout/transactionSlice';
import { I18nProvider } from './shared/i18n/I18nProvider';
import { fakeExtra } from './test-support/extra';
import { FakeProductsApi, makeProduct } from './test-support/products';
import { FakeTransactionsApi, makeTransaction } from './test-support/transactions';

expect.extend(toHaveNoViolations);

type TestStore = ReturnType<typeof makeStore>['store'];

function renderApp(lang: 'en' | 'es', prepare: (store: TestStore) => void = () => {}) {
  localStorage.clear();
  localStorage.setItem('lang', lang);
  const products = new FakeProductsApi();
  products.outcomes.push([
    makeProduct({ id: 'p-1' }),
    makeProduct({ id: 'p-2', name: 'Last One', stock: 1 }),
    makeProduct({ id: 'p-3', name: 'Gone', stock: 0 }),
  ]);
  const transactions = new FakeTransactionsApi();
  transactions.createOutcomes.push(makeTransaction());
  const { store } = makeStore({
    ...fakeExtra(),
    productsApi: products,
    transactionsApi: transactions,
  });
  prepare(store);
  const view = render(
    <I18nProvider>
      <Provider store={store}>
        <App />
      </Provider>
    </I18nProvider>,
  );
  return { store, ...view };
}

const goToSummary = (store: TestStore) => {
  store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));
  store.dispatch(
    saveDelivery({ ...emptyDelivery, fullName: 'Ana Perez', address: 'Calle 10 # 20-30' }),
  );
  cardVault.put({
    number: '4242424242424242',
    cvc: '123',
    expMonth: '12',
    expYear: '30',
    holder: 'ANA',
  });
};

describe.each(['en', 'es'] as const)('accessibility (%s)', (lang) => {
  afterEach(() => cardVault.clear());

  it('the catalogue has no detectable violations', async () => {
    const { container } = renderApp(lang);
    await screen.findByRole('list');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('the card and delivery dialog has none, with its errors showing', async () => {
    const { container } = renderApp(lang, (store) =>
      store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 })),
    );
    await userEvent.click(await screen.findByRole('button', { name: /continu/i }));

    expect(screen.getAllByText(/./, { selector: '.field__error' }).length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('the summary has none', async () => {
    const { container } = renderApp(lang, goToSummary);
    await screen.findByRole('dialog');

    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['APPROVED', 'DECLINED', 'ERROR', 'PENDING'] as const)(
    'the %s result has none',
    async (status) => {
      const { container } = renderApp(lang, (store) => {
        goToSummary(store);
        store.dispatch(transactionReceived(makeTransaction({ status })));
        store.dispatch(showResult());
      });
      await screen.findByRole('heading', { level: 1 });

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});

describe('screen reader and keyboard support', () => {
  afterEach(() => cardVault.clear());

  it('the first tab stop skips the header and lands on the page', async () => {
    renderApp('en');
    await screen.findByRole('list');

    await userEvent.tab();
    expect(screen.getByRole('link', { name: /skip to the main content/i })).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    expect(window.location.hash).toBe('#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('has the landmarks a screen reader jumps between', async () => {
    renderApp('en');
    await screen.findByRole('list');

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('names each language in its own language and says which one is on', async () => {
    renderApp('en');
    await screen.findByRole('list');
    const group = screen.getByRole('group', { name: 'Language' });

    const english = screen.getByRole('button', { name: 'English' });
    const spanish = screen.getByRole('button', { name: 'Español' });
    expect(group).toContainElement(english);
    expect(english).toHaveAttribute('aria-pressed', 'true');
    expect(spanish).toHaveAttribute('aria-pressed', 'false');
    expect(spanish).toHaveAttribute('lang', 'es');
  });

  it('switching language retitles the whole page, the tab and the group name', async () => {
    renderApp('en');
    await screen.findByRole('list');
    expect(document.title).toBe('Desk gear · Deskhaus');

    await userEvent.click(screen.getByRole('button', { name: 'Español' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Todo para equipar tu escritorio' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Idioma' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Productos' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe('Accesorios de escritorio · Deskhaus');
  });

  it('the tab title follows the step', async () => {
    const { store } = renderApp('en');
    await screen.findByRole('list');

    await userEvent.click(screen.getAllByRole('button', { name: /pay with credit card/i })[0]);
    expect(document.title).toBe('Card and delivery · Deskhaus');

    goToSummary(store);
    await waitFor(() => expect(document.title).toBe('Order summary · Deskhaus'));
  });

  it('puts the header and footer out of reach while a dialog is open', async () => {
    renderApp('en');
    await userEvent.click(
      (await screen.findAllByRole('button', { name: /pay with credit card/i }))[0],
    );

    expect(document.querySelector('header')).toHaveAttribute('inert');
    expect(document.querySelector('footer')).toHaveAttribute('inert');
    expect(screen.getByRole('main')).toHaveAttribute('inert');
  });

  it('describes a product button with its price, not just its name', async () => {
    renderApp('en');
    const button = (
      await screen.findAllByRole('button', { name: /pay with credit card: wireless/i })
    )[0];

    expect(button).toHaveAccessibleDescription(/\$/);
  });

  it('announces a low stock badge as text, not as colour alone', async () => {
    renderApp('en');

    expect(await screen.findByText('Last unit')).toBeInTheDocument();
    expect(screen.getAllByText('Sold out').length).toBeGreaterThan(0);
  });

  it('shows form errors in Spanish, tied to their fields', async () => {
    renderApp('es', (store) => store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 })));

    await userEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    const number = screen.getByLabelText('Número de tarjeta');
    expect(number).toHaveAttribute('aria-invalid', 'true');
    expect(number).toHaveAccessibleDescription('Ingresa el número de tarjeta');
    expect(number).toHaveFocus();
  });

  it('the result is announced in the chosen language and takes focus', async () => {
    renderApp('es', (store) => {
      goToSummary(store);
      store.dispatch(transactionReceived(makeTransaction({ status: 'APPROVED' })));
      store.dispatch(showResult());
    });

    const heading = await screen.findByRole('heading', { level: 1, name: 'Pago aprobado' });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Pago aprobado');
  });
});
