import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { cardVault } from './card/cardVault';
import { resetCheckout } from './checkoutSlice';
import { selectTransaction } from './transactionSlice';

/** Stands in for the result screen until it ships; keeps the flow from dead-ending. */
export function CheckoutPlaceholder() {
  const dispatch = useAppDispatch();
  const transaction = useAppSelector(selectTransaction);

  function back() {
    cardVault.clear();
    dispatch(resetCheckout());
  }

  return (
    <div className="wrap">
      <section className="hero" data-enter>
        <h1 className="hero__title">Payment result</h1>
        <p className="hero__lead" role="status">
          {transaction ? `Status: ${transaction.status}` : 'This step opens in the next release.'}
        </p>
        <button className="btn btn--secondary btn--inline" type="button" onClick={back}>
          Back to products
        </button>
      </section>
    </div>
  );
}
