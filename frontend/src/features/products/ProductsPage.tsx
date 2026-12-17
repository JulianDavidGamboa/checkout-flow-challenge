import { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useI18n } from '../../shared/i18n/i18n';
import { startCheckout } from '../checkout/checkoutSlice';
import { ProductCard } from './components/ProductCard';
import { ProductSkeleton } from './components/ProductSkeleton';
import { TrustStrip } from './components/TrustStrip';
import { ProductToolbar } from './components/ProductToolbar';
import { visibleProducts } from './productDisplay';
import type { SortKey } from './productDisplay';
import {
  fetchProducts,
  selectProducts,
  selectProductsError,
  selectProductsStatus,
} from './productsSlice';
import './products.css';

/** Container: owns loading and the checkout hand-off; the cards only render and report clicks. */
export function ProductsPage() {
  const dispatch = useAppDispatch();
  const { t, failure } = useI18n();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectProductsStatus);
  const error = useAppSelector(selectProductsError);

  // Every visit refreshes the list (stock changes after each purchase); leaving cancels the request.
  useEffect(() => {
    const request = dispatch(fetchProducts());
    return () => request.abort();
  }, [dispatch]);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('featured');
  const shown = useMemo(() => visibleProducts(products, query, sort), [products, query, sort]);

  const hasProducts = products.length > 0;
  const firstLoad = !hasProducts && (status === 'idle' || status === 'loading');

  return (
    <>
      <section className="hero" data-enter>
        <div className="hero__inner">
          <div className="hero__copy">
            <p className="hero__eyebrow">{t('The desk collection')}</p>
            <h1 className="hero__title">{t('Desk gear for your setup')}</h1>
            <p className="hero__lead">
              {t('Pick a product and pay by card. Delivery and fees are shown before you confirm.')}
            </p>
            <a className="btn btn--primary btn--inline hero__cta" href="#products">
              {t('Shop the collection')}
            </a>
          </div>
          <img
            className="hero__image"
            src="/products/headphones.webp"
            alt=""
            width={900}
            height={900}
            fetchPriority="high"
          />
        </div>
      </section>

      <TrustStrip />

      <div className="wrap products-page" id="products">
        <h2 className="section-title">{t('All products')}</h2>

        {error && (
          <div className="notice" role="alert">
            <p className="notice__text">{failure({ message: error, code: null })}</p>
            <button
              className="btn btn--secondary"
              type="button"
              onClick={() => void dispatch(fetchProducts())}
            >
              {t('Try again')}
            </button>
          </div>
        )}

        {firstLoad && (
          <>
            <p className="visually-hidden" role="status">
              {t('Loading products')}
            </p>
            <ProductSkeleton />
          </>
        )}

        {hasProducts && (
          <>
            <ProductToolbar
              query={query}
              sort={sort}
              shown={shown.length}
              onQuery={setQuery}
              onSort={setSort}
            />
            {shown.length > 0 ? (
              <ul className="product-grid" aria-label={t('Products')}>
                {shown.map((product, index) => (
                  <li className="product-grid__item" key={product.id}>
                    <ProductCard
                      product={product}
                      priority={index === 0}
                      onPay={(productId) => dispatch(startCheckout({ productId, quantity: 1 }))}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty" role="status">
                <p>{t('No products match your search.')}</p>
                <button
                  className="btn btn--secondary btn--inline"
                  type="button"
                  onClick={() => setQuery('')}
                >
                  {t('Clear search')}
                </button>
              </div>
            )}
          </>
        )}

        {!hasProducts && status === 'succeeded' && (
          <p className="empty">{t('No products available right now. Please check back soon.')}</p>
        )}
      </div>
    </>
  );
}
