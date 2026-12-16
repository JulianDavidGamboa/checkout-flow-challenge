import { useAppDispatch } from '../../app/hooks';
import { resetCheckout } from './checkoutSlice';

/** Stands in for the card and delivery step until it ships; keeps the flow from dead-ending. */
export function CheckoutPlaceholder() {
  const dispatch = useAppDispatch();

  return (
    <div className="wrap">
      <section className="hero" data-enter>
        <h1 className="hero__title">Card and delivery</h1>
        <p className="hero__lead">Your selection is saved. This step opens in the next release.</p>
        <button
          className="btn btn--secondary btn--inline"
          type="button"
          onClick={() => dispatch(resetCheckout())}
        >
          Back to products
        </button>
      </section>
    </div>
  );
}
