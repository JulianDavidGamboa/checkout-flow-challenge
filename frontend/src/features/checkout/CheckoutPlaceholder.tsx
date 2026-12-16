import { useAppDispatch } from '../../app/hooks';
import { cardVault } from './card/cardVault';
import { resetCheckout } from './checkoutSlice';

/** Stands in for the summary and result steps until they ship; keeps the flow from dead-ending. */
export function CheckoutPlaceholder() {
  const dispatch = useAppDispatch();

  function back() {
    cardVault.clear();
    dispatch(resetCheckout());
  }

  return (
    <div className="wrap">
      <section className="hero" data-enter>
        <h1 className="hero__title">Review and pay</h1>
        <p className="hero__lead">Your details are saved. This step opens in the next release.</p>
        <button className="btn btn--secondary btn--inline" type="button" onClick={back}>
          Back to products
        </button>
      </section>
    </div>
  );
}
