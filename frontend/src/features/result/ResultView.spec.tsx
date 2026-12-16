import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeTransaction } from '../../test-support/transactions';
import { ResultView } from './ResultView';

const delivery = {
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: '',
};

function renderView(props: Partial<Parameters<typeof ResultView>[0]> = {}) {
  const handlers = {
    onBack: jest.fn(),
    onRetry: jest.fn(),
    onCheckAgain: jest.fn(),
    onStay: jest.fn(),
  };
  render(
    <ResultView
      transaction={makeTransaction({ status: 'APPROVED' })}
      delivery={delivery}
      redirectIn={null}
      waitedTooLong={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

const plain = (text: string | null) => (text ?? '').replace(/ /g, ' ');

describe('ResultView', () => {
  describe('approved', () => {
    it('confirms the order with its reference, total and destination', () => {
      renderView({ transaction: makeTransaction({ status: 'APPROVED', reference: 'ORD-123' }) });

      expect(
        screen.getByRole('heading', { level: 1, name: 'Payment approved' }),
      ).toBeInTheDocument();
      expect(screen.getByText('ORD-123')).toBeInTheDocument();
      expect(plain(screen.getByText(/200\.900/).textContent)).toContain('$ 200.900');
      expect(screen.getByText(/Calle 10 # 20-30, Bogota, Cundinamarca/)).toBeInTheDocument();
    });

    it('goes back to the products', async () => {
      const { onBack } = renderView();

      await userEvent.click(screen.getByRole('button', { name: /back to products/i }));

      expect(onBack).toHaveBeenCalledTimes(1);
    });

    it('does not offer to try another card', () => {
      renderView();

      expect(screen.queryByRole('button', { name: /try another card/i })).not.toBeInTheDocument();
    });

    it('says it will go back on its own, and lets the customer stay', async () => {
      const { onStay } = renderView({ redirectIn: 7 });

      expect(screen.getByText(/back to the products in 7 seconds/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /stay on this page/i }));
      expect(onStay).toHaveBeenCalledTimes(1);
    });

    it('shows no countdown once it is stopped', () => {
      renderView({ redirectIn: null });

      expect(screen.queryByText(/back to the products in/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /stay on this page/i })).not.toBeInTheDocument();
    });
  });

  describe('declined', () => {
    it('says the card was declined and offers another card or the products', async () => {
      const { onRetry } = renderView({ transaction: makeTransaction({ status: 'DECLINED' }) });

      expect(
        screen.getByRole('heading', { level: 1, name: 'Payment declined' }),
      ).toBeInTheDocument();
      expect(screen.getByText(/you were not charged/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /try another card/i }));
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /back to products/i })).toBeInTheDocument();
    });
  });

  describe('error', () => {
    it('says the payment could not be completed and points to the reference', () => {
      renderView({ transaction: makeTransaction({ status: 'ERROR', reference: 'ORD-9' }) });

      expect(screen.getByRole('heading', { level: 1, name: 'Payment failed' })).toBeInTheDocument();
      expect(screen.getByText(/ORD-9/)).toBeInTheDocument();
      expect(screen.getByText(/contact us/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /back to products/i })).toBeInTheDocument();
    });
  });

  describe('pending', () => {
    it('says the payment is being confirmed and keeps the customer informed', () => {
      renderView({ transaction: makeTransaction({ status: 'PENDING' }) });

      expect(
        screen.getByRole('heading', { level: 1, name: 'Confirming your payment' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /check again/i })).not.toBeInTheDocument();
    });

    it('offers to check again once it has waited too long', async () => {
      const { onCheckAgain } = renderView({
        transaction: makeTransaction({ status: 'PENDING' }),
        waitedTooLong: true,
      });

      expect(screen.getByText(/taking longer than usual/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /check again/i }));
      expect(onCheckAgain).toHaveBeenCalledTimes(1);
    });
  });

  it('announces the outcome politely and puts focus on the heading', () => {
    renderView();

    expect(screen.getByRole('status')).toHaveTextContent('Payment approved');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});
