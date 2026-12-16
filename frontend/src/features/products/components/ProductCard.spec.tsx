import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeProduct } from '../../../test-support/products';
import { ProductCard } from './ProductCard';

const renderCard = (overrides = {}, onPay = jest.fn()) => {
  render(<ProductCard product={makeProduct(overrides)} onPay={onPay} />);
  return onPay;
};

describe('ProductCard', () => {
  it('shows the name, description, price and stock', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Wireless Headphones' })).toBeInTheDocument();
    expect(screen.getByText('Over-ear, 30 hour battery.')).toBeInTheDocument();
    expect(screen.getByText(/189\.900/)).toBeInTheDocument();
    expect(screen.getByText('12 in stock')).toBeInTheDocument();
  });

  it('starts the checkout for this product when paying', async () => {
    const onPay = renderCard({ id: 'p-9' });

    await userEvent.click(screen.getByRole('button', { name: /pay with credit card/i }));

    expect(onPay).toHaveBeenCalledTimes(1);
    expect(onPay).toHaveBeenCalledWith('p-9');
  });

  it('names the product in the button so a screen reader can tell the buttons apart', () => {
    renderCard();

    expect(
      screen.getByRole('button', { name: 'Pay with credit card: Wireless Headphones' }),
    ).toBeInTheDocument();
  });

  it('flags the last unit', () => {
    renderCard({ stock: 1 });

    expect(screen.getByText('Last unit')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pay with credit card/i })).toBeEnabled();
  });

  it('flags low stock with the exact count', () => {
    renderCard({ stock: 3 });

    expect(screen.getByText('Only 3 left')).toBeInTheDocument();
  });

  it('does not let a sold out product be bought', async () => {
    const onPay = renderCard({ stock: 0 });

    const button = screen.getByRole('button', { name: /sold out/i });
    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(onPay).not.toHaveBeenCalled();
    expect(screen.queryByText(/in stock/i)).not.toBeInTheDocument();
  });

  describe('image', () => {
    it('is lazy, async decoded and sized so the page does not jump while it loads', () => {
      renderCard();

      const image = screen.getByRole('img', { name: 'Wireless Headphones' });
      expect(image).toHaveAttribute('src', 'https://images.test/headphones.jpg');
      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image).toHaveAttribute('decoding', 'async');
      expect(image).toHaveAttribute('width');
      expect(image).toHaveAttribute('height');
    });

    it('falls back to the product initials when the picture cannot load', () => {
      renderCard();

      fireEvent.error(screen.getByRole('img', { name: 'Wireless Headphones' }));

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByTestId('product-image-fallback')).toHaveTextContent('WH');
    });

    it('does not show a broken image for an empty url', () => {
      renderCard({ imageUrl: '' });

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByTestId('product-image-fallback')).toBeInTheDocument();
    });
  });
});
