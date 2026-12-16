import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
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
          <p className="hero__eyebrow">The desk collection</p>
          <h1 className="hero__title">Desk gear for your setup</h1>
          <p className="hero__lead">
            Pick a product and pay by card. Delivery and fees are shown before you confirm.
          </p>
          <a className="btn btn--primary btn--inline hero__cta" href="#products">
            Shop the collection
          </a>
          <ul className="hero__points">
            <li>Pay by card in minutes</li>
            <li>Delivery fee shown up front</li>
            <li>Live stock</li>
          </ul>
        </div>
      </section>

      <div className="wrap products-page" id="products">
        <h2 className="section-title">All products</h2>

        {error && (
          <div className="notice" role="alert">
            <p className="notice__text">{error}</p>
            <button
              className="btn btn--secondary"
              type="button"
              onClick={() => void dispatch(fetchProducts())}
            >
              Try again
            </button>
          </div>
        )}

        {firstLoad && (
          <>
            <p className="visually-hidden" role="status">
              Loading products
            </p>
            <ProductSkeleton />
          </>
        )}

        {hasProducts && (
          <ul className="product-grid" aria-label="Products">
            {products.map((product) => (
              <li className="product-grid__item" key={product.id}>
                <ProductCard
                  product={product}
                  onPay={(productId) => dispatch(startCheckout({ productId, quantity: 1 }))}
                />
              </li>
            ))}
          </ul>
        )}

        {!hasProducts && status === 'succeeded' && (
          <p className="empty">No products available right now. Please check back soon.</p>
        )}
      </div>
    </>
  );
}
