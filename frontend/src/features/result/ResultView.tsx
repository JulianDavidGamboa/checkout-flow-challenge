import { useEffect, useRef } from 'react';
import { useI18n } from '../../shared/i18n/i18n';
import type { MessageKey } from '../../shared/i18n/es';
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

const COPY: Record<Transaction['status'], { title: MessageKey; tone: string }> = {
  APPROVED: { title: 'Payment approved', tone: 'ok' },
  DECLINED: { title: 'Payment declined', tone: 'bad' },
  ERROR: { title: 'Payment failed', tone: 'bad' },
  PENDING: { title: 'Confirming your payment', tone: 'wait' },
};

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
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { title, tone } = COPY[transaction.status];

  // A new outcome is announced by moving focus to it, so keyboard and screen reader users notice.
  useEffect(() => {
    headingRef.current?.focus();
  }, [transaction.status]);

  return (
    <section className={`result result--${tone}`}>
      <p className="visually-hidden" role="status">
        {t(title)}
      </p>
      <h1 className="result__title" ref={headingRef} tabIndex={-1}>
        {t(title)}
      </h1>

      {transaction.status === 'APPROVED' && (
        <>
          <p className="result__lead">{t('Thank you. Your order is confirmed.')}</p>
          <dl className="result__facts">
            <div>
              <dt>{t('Reference')}</dt>
              <dd>{transaction.reference}</dd>
            </div>
            <div>
              <dt>{t('Total paid')}</dt>
              <dd>{formatMoney(transaction.amounts.totalCents, transaction.currency)}</dd>
            </div>
            {delivery && (
              <div>
                <dt>{t('Delivering to')}</dt>
                <dd>{`${delivery.address}, ${delivery.city}, ${delivery.region}`}</dd>
              </div>
            )}
          </dl>
          {redirectIn !== null && (
            <p className="result__note">
              {redirectIn === 1
                ? t('Back to the products in 1 second.')
                : t('Back to the products in {n} seconds.', { n: redirectIn })}
            </p>
          )}
        </>
      )}

      {transaction.status === 'DECLINED' && (
        <p className="result__lead">
          {t('The card was declined, so you were not charged. You can try another card.')}
        </p>
      )}

      {transaction.status === 'ERROR' && (
        <p className="result__lead">
          {t('We could not complete your payment. Contact us and quote reference')}{' '}
          <strong>{transaction.reference}</strong>.
        </p>
      )}

      {transaction.status === 'PENDING' && (
        <p className="result__lead">
          {waitedTooLong
            ? t(
                'This is taking longer than usual. Your bank has not answered yet; you can check again in a moment.',
              )
            : t('Your bank is confirming the payment. This page updates by itself.')}
        </p>
      )}

      <div className="result__actions">
        {transaction.status === 'DECLINED' && (
          <button className="btn btn--primary" type="button" onClick={onRetry}>
            {t('Try another card')}
          </button>
        )}
        {transaction.status === 'PENDING' && waitedTooLong && (
          <button className="btn btn--primary" type="button" onClick={onCheckAgain}>
            {t('Check again')}
          </button>
        )}
        {redirectIn !== null && (
          <button className="btn btn--secondary" type="button" onClick={onStay}>
            {t('Stay on this page')}
          </button>
        )}
        <button
          className={`btn ${transaction.status === 'APPROVED' ? 'btn--primary' : 'btn--secondary'}`}
          type="button"
          onClick={onBack}
        >
          {t('Back to products')}
        </button>
      </div>
    </section>
  );
}
