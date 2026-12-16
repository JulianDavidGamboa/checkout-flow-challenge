import { useEffect, useRef } from 'react';
import { formatMoney } from '../../shared/lib/money';
import type { DeliveryDraft } from '../checkout/checkoutSlice';
import type { Transaction } from '../checkout/types';
import './result.css';

interface Props {
  transaction: Transaction;
  delivery: DeliveryDraft | null;
  /** Seconds left before it returns to the products by itself; null when it will not. */
  redirectIn: number | null;
  /** The payment is still unconfirmed after the screen stopped asking. */
  waitedTooLong: boolean;
  onBack: () => void;
  onRetry: () => void;
  onCheckAgain: () => void;
  onStay: () => void;
}

const COPY = {
  APPROVED: { title: 'Payment approved', tone: 'ok' },
  DECLINED: { title: 'Payment declined', tone: 'bad' },
  ERROR: { title: 'Payment failed', tone: 'bad' },
  PENDING: { title: 'Confirming your payment', tone: 'wait' },
} as const;

/** Presentational: the outcome of the payment and the next step for each case. */
export function ResultView({
  transaction,
  delivery,
  redirectIn,
  waitedTooLong,
  onBack,
  onRetry,
  onCheckAgain,
  onStay,
}: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { title, tone } = COPY[transaction.status];

  // A new outcome is announced by moving focus to it, so keyboard and screen reader users notice.
  useEffect(() => {
    headingRef.current?.focus();
  }, [transaction.status]);

  return (
    <section className={`result result--${tone}`}>
      <p className="visually-hidden" role="status">
        {title}
      </p>
      <h1 className="result__title" ref={headingRef} tabIndex={-1}>
        {title}
      </h1>

      {transaction.status === 'APPROVED' && (
        <>
          <p className="result__lead">Thank you. Your order is confirmed.</p>
          <dl className="result__facts">
            <div>
              <dt>Reference</dt>
              <dd>{transaction.reference}</dd>
            </div>
            <div>
              <dt>Total paid</dt>
              <dd>{formatMoney(transaction.amounts.totalCents, transaction.currency)}</dd>
            </div>
            {delivery && (
              <div>
                <dt>Delivering to</dt>
                <dd>{`${delivery.address}, ${delivery.city}, ${delivery.region}`}</dd>
              </div>
            )}
          </dl>
          {redirectIn !== null && (
            <p className="result__note">
              {`Back to the products in ${redirectIn} ${redirectIn === 1 ? 'second' : 'seconds'}.`}
            </p>
          )}
        </>
      )}

      {transaction.status === 'DECLINED' && (
        <p className="result__lead">
          The card was declined, so you were not charged. You can try another card.
        </p>
      )}

      {transaction.status === 'ERROR' && (
        <p className="result__lead">
          We could not complete your payment. Contact us and quote reference{' '}
          <strong>{transaction.reference}</strong>.
        </p>
      )}

      {transaction.status === 'PENDING' && (
        <p className="result__lead">
          {waitedTooLong
            ? 'This is taking longer than usual. Your bank has not answered yet; you can check again in a moment.'
            : 'Your bank is confirming the payment. This page updates by itself.'}
        </p>
      )}

      <div className="result__actions">
        {transaction.status === 'DECLINED' && (
          <button className="btn btn--primary" type="button" onClick={onRetry}>
            Try another card
          </button>
        )}
        {transaction.status === 'PENDING' && waitedTooLong && (
          <button className="btn btn--primary" type="button" onClick={onCheckAgain}>
            Check again
          </button>
        )}
        {redirectIn !== null && (
          <button className="btn btn--secondary" type="button" onClick={onStay}>
            Stay on this page
          </button>
        )}
        <button
          className={`btn ${transaction.status === 'APPROVED' ? 'btn--primary' : 'btn--secondary'}`}
          type="button"
          onClick={onBack}
        >
          Back to products
        </button>
      </div>
    </section>
  );
}
