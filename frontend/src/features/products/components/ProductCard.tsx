import { formatMoney } from '../../../shared/lib/money';
import { LOW_STOCK_AT, stockLabel } from '../productDisplay';
import type { Product } from '../types';
import { ProductImage } from './ProductImage';

interface Props {
  product: Product;
  onPay: (productId: string) => void;
}

export function ProductCard({ product, onPay }: Props) {
  const soldOut = product.stock <= 0;
  const label = stockLabel(product.stock);

  return (
    <article className={`product-card${soldOut ? ' product-card--sold-out' : ''}`}>
      <div className="product-card__frame">
        <ProductImage src={product.imageUrl} name={product.name} />
        {soldOut && <span className="product-card__badge">Sold out</span>}
        {!soldOut && label && product.stock <= LOW_STOCK_AT && (
          <span className="product-card__badge product-card__badge--low">{label}</span>
        )}
      </div>
      <div className="product-card__body">
        <h2 className="product-card__name">{product.name}</h2>
        <p className="product-card__description">{product.description}</p>
        <div className="product-card__meta">
          <p className="product-card__price">{formatMoney(product.priceCents, product.currency)}</p>
          {label && product.stock > LOW_STOCK_AT && <p className="product-card__stock">{label}</p>}
        </div>
        {soldOut ? (
          <button className="btn" type="button" disabled>
            Sold out
          </button>
        ) : (
          <button
            className="btn btn--primary"
            type="button"
            aria-label={`Pay with credit card: ${product.name}`}
            onClick={() => onPay(product.id)}
          >
            Pay with credit card
          </button>
        )}
      </div>
    </article>
  );
}
