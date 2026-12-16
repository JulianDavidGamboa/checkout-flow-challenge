import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useI18n } from '../../shared/i18n/i18n';
import { startCheckout } from '../checkout/checkoutSlice';
import { ProductCard } from './components/ProductCard';
import { ProductSkeleton } from './components/ProductSkeleton';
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

  const hasProducts = products.length > 0;
  const firstLoad = !hasProducts && (status === 'idle' || status === 'loading');

  return (
    <>
      <section className="hero" data-enter>
        <div className="hero__inner">
          <p className="hero__eyebrow">{t('The desk collection')}</p>
          <h1 className="hero__title">{t('Desk gear for your setup')}</h1>
          <p className="hero__lead">
            {t('Pick a product and pay by card. Delivery and fees are shown before you confirm.')}
          </p>
          <a className="btn btn--primary btn--inline hero__cta" href="#products">
            {t('Shop the collection')}
          </a>
          <ul className="hero__points">
            <li>{t('Pay by card in minutes')}</li>
            <li>{t('Delivery fee shown up front')}</li>
            <li>{t('Live stock')}</li>
          </ul>
        </div>
      </section>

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
          <ul className="product-grid" aria-label={t('Products')}>
            {products.map((product, index) => (
              <li className="product-grid__item" key={product.id}>
                <ProductCard
                  product={product}
                  priority={index === 0}
                  onPay={(productId) => dispatch(startCheckout({ productId, quantity: 1 }))}
                />
              </li>
            ))}
          </ul>
        )}

        {!hasProducts && status === 'succeeded' && (
          <p className="empty">{t('No products available right now. Please check back soon.')}</p>
        )}
      </div>
    </>
  );
}
