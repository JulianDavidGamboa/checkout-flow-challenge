import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Modal } from '../../../shared/ui/Modal';
import { selectProducts } from '../../products/productsSlice';
import { cardVault } from '../card/cardVault';
import { cancelCheckout } from '../checkoutSlice';
import {
  openTransaction,
  selectTransaction,
  selectTransactionError,
  selectTransactionStatus,
} from '../transactionSlice';
import { SummaryBackdrop } from './SummaryBackdrop';
import './summary.css';

/** Asking again cannot change these answers, so the screen offers only a way back. */
const FINAL_ERRORS = new Set([
  'STOCK_INSUFFICIENT',
  'QUANTITY_LIMIT_EXCEEDED',
  'PRODUCT_NOT_FOUND',
]);

/** Container for step 3: gets the server's amounts, then hands them to the presentational summary. */
export function SummaryStep() {
  const dispatch = useAppDispatch();
  const transaction = useAppSelector(selectTransaction);
  const status = useAppSelector(selectTransactionStatus);
  const error = useAppSelector(selectTransactionError);
  const delivery = useAppSelector((state) => state.checkout.delivery);
  const productId = useAppSelector((state) => state.checkout.productId);
  const product = useAppSelector(selectProducts).find((item) => item.id === productId);

  useEffect(() => {
    void dispatch(openTransaction());
  }, [dispatch]);

  function cancel() {
    cardVault.clear();
    dispatch(cancelCheckout());
  }

  if (transaction && status !== 'failed') {
    return (
      <SummaryBackdrop
        transaction={transaction}
        productName={product?.name}
        delivery={delivery}
        onCancel={cancel}
      />
    );
  }

  return (
    <Modal titleId="summary-title" variant="sheet" onClose={cancel}>
      <div className="summary">
        <header className="summary__header">
          <h2 className="summary__title" id="summary-title">
            Order summary
          </h2>
        </header>
        <div className="summary__body">
          {error ? (
            <p className="summary__error" role="alert">
              {error.message}
            </p>
          ) : (
            <p className="summary__wait" role="status">
              Preparing your order…
            </p>
          )}
        </div>
        {error && (
          <footer className="summary__footer">
            <button className="btn btn--secondary" type="button" onClick={cancel}>
              Back to products
            </button>
            {!(error.code && FINAL_ERRORS.has(error.code)) && (
              <button
                className="btn btn--primary"
                type="button"
                onClick={() => void dispatch(openTransaction())}
              >
                Try again
              </button>
            )}
          </footer>
        )}
      </div>
    </Modal>
  );
}
