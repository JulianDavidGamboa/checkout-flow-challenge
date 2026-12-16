import { useId } from 'react';
import { useI18n } from '../../../shared/i18n/i18n';
import { formatMoney } from '../../../shared/lib/money';
import { LOW_STOCK_AT, stockLabel } from '../productDisplay';
import type { Product } from '../types';
import { ProductImage } from './ProductImage';

interface Props {
  product: Product;
  onPay: (productId: string) => void;
  priority?: boolean;
}

export function ProductCard({ product, onPay, priority = false }: Props) {
  const { t } = useI18n();
  const priceId = useId();
  const soldOut = product.stock <= 0;
  const label = stockLabel(product.stock, t);

  return (
    <article className={`product-card${soldOut ? ' product-card--sold-out' : ''}`}>
      <div className="product-card__frame">
        <ProductImage src={product.imageUrl} name={product.name} priority={priority} />
        {soldOut && <span className="product-card__badge">{t('Sold out')}</span>}
        {!soldOut && label && product.stock <= LOW_STOCK_AT && (
          <span className="product-card__badge product-card__badge--low">{label}</span>
        )}
      </div>
      <div className="product-card__body">
        <h2 className="product-card__name">{product.name}</h2>
        <p className="product-card__description">{product.description}</p>
        <div className="product-card__meta">
          <p className="product-card__price" id={priceId}>
            {formatMoney(product.priceCents, product.currency)}
          </p>
          {label && product.stock > LOW_STOCK_AT && <p className="product-card__stock">{label}</p>}
        </div>
        {soldOut ? (
          <button className="btn" type="button" disabled>
            {t('Sold out')}
          </button>
        ) : (
          <button
            className="btn btn--primary"
            type="button"
            aria-label={`${t('Pay with credit card')}: ${product.name}`}
            aria-describedby={priceId}
            onClick={() => onPay(product.id)}
          >
            {t('Pay with credit card')}
          </button>
        )}
      </div>
    </article>
  );
}
