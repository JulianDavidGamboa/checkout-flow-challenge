import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import App from './App';
import { makeStore } from './app/store';
import { startCheckout } from './features/checkout/checkoutSlice';

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the current checkout step', () => {
    const { store } = makeStore();
    store.dispatch(startCheckout({ productId: 'p-1', quantity: 1 }));

    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );

    expect(screen.getByRole('heading', { name: /checkout/i })).toBeInTheDocument();
    expect(screen.getByTestId('current-step')).toHaveTextContent('CARD_DELIVERY');
  });
});
