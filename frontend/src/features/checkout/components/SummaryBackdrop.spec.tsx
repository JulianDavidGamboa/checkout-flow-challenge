import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeTransaction } from '../../../test-support/transactions';
import { SummaryBackdrop } from './SummaryBackdrop';

const delivery = {
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: '',
};

function renderSummary(props: Partial<Parameters<typeof SummaryBackdrop>[0]> = {}) {
  const onCancel = jest.fn();
  render(
    <SummaryBackdrop
      transaction={makeTransaction()}
      productName="Wireless Headphones"
      delivery={delivery}
      onCancel={onCancel}
      {...props}
    />,
  );
  return { onCancel };
}

/** The currency format uses a non-breaking space; the tests read it as a plain one. */
const plain = (text: string | null) => (text ?? '').replace(/\u00a0/g, ' ');

const rows = () => {
  const terms = screen.getAllByRole('term').map((node) => plain(node.textContent));
  const values = screen.getAllByRole('definition').map((node) => plain(node.textContent));
  return terms.map((term, index) => [term, values[index]]);
};

describe('SummaryBackdrop', () => {
  it('is a dialog named Order summary', () => {
    renderSummary();

    expect(screen.getByRole('dialog', { name: 'Order summary' })).toBeInTheDocument();
  });

  it('lists the product, the base fee, the delivery fee and the total, in that order', () => {
    renderSummary();

    expect(rows()).toEqual([
      ['Wireless Headphones', '$ 189.900'],
      ['Base fee', '$ 3.000'],
      ['Delivery', '$ 8.000'],
      ['Total', '$ 200.900'],
    ]);
  });

  it('shows the quantity when buying more than one', () => {
    renderSummary({
      transaction: makeTransaction({
        quantity: 2,
        amounts: {
          productCents: 37980000,
          baseFeeCents: 300000,
          deliveryFeeCents: 800000,
          totalCents: 39080000,
        },
      }),
    });

    expect(rows()[0]).toEqual(['Wireless Headphones × 2', '$ 379.800']);
  });

  it('falls back to a generic label when the product name is not known yet', () => {
    renderSummary({ productName: undefined });

    expect(rows()[0][0]).toBe('Product');
  });

  it('says where it is going', () => {
    renderSummary();

    const place = screen.getByText('Deliver to').parentElement as HTMLElement;
    expect(within(place).getByText('Ana Perez')).toBeInTheDocument();
    expect(within(place).getByText('Calle 10 # 20-30, Bogota, Cundinamarca')).toBeInTheDocument();
  });

  it('offers a Pay button carrying the total', () => {
    renderSummary();

    expect(screen.getByRole('button', { name: /^Pay \$\s200\.900$/ })).toBeInTheDocument();
  });

  it('keeps Pay disabled until a payment handler is provided', () => {
    renderSummary();

    expect(screen.getByRole('button', { name: /^pay/i })).toBeDisabled();
  });

  it('pays through the provided handler, once per click', async () => {
    const onPay = jest.fn();
    renderSummary({ onPay });

    await userEvent.click(screen.getByRole('button', { name: /^pay/i }));

    expect(onPay).toHaveBeenCalledTimes(1);
  });

  it('can be cancelled', async () => {
    const { onCancel } = renderSummary();

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('is a bottom sheet', () => {
    renderSummary();

    expect(screen.getByRole('dialog')).toHaveClass('modal--sheet');
  });

  describe('payment', () => {
    it('is disabled while the customer has not finished (canPay false), even with a handler', () => {
      renderSummary({ onPay: jest.fn(), canPay: false });

      expect(screen.getByRole('button', { name: /^pay/i })).toBeDisabled();
    });

    it('shows the consent it is given above the buttons', () => {
      renderSummary({ consent: <p>Accept things</p> });

      expect(screen.getByText('Accept things')).toBeInTheDocument();
    });

    it('while paying, says so, blocks a second press and cannot be cancelled', async () => {
      const onPay = jest.fn();
      const { onCancel } = renderSummary({ onPay, paying: true });

      const button = screen.getByRole('button', { name: /processing/i });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
      await userEvent.keyboard('{Escape}');
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('announces an error from the last attempt', () => {
      renderSummary({ error: 'Provider unavailable' });

      expect(screen.getByRole('alert')).toHaveTextContent('Provider unavailable');
    });

    it('asks for the card again when it is gone, instead of offering Pay', async () => {
      const onEnterCard = jest.fn();
      renderSummary({ cardMissing: true, onEnterCard, onPay: jest.fn() });

      expect(screen.getByText(/we don't keep your card/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^pay/i })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /enter card again/i }));
      expect(onEnterCard).toHaveBeenCalledTimes(1);
    });
  });
});
