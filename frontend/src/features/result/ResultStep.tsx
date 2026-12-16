import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useI18n } from '../../shared/i18n/i18n';
import { cardVault } from '../checkout/card/cardVault';
import { editCheckout, resetCheckout } from '../checkout/checkoutSlice';
import {
  refreshTransaction,
  selectTransaction,
  selectTransactionError,
  selectTransactionStatus,
} from '../checkout/transactionSlice';
import { ResultView } from './ResultView';
import './result.css';

const POLL_EVERY_MS = 3000;
const MAX_POLLS = 10;
const REDIRECT_AFTER_S = 10;

/** Container for step 4: shows the outcome, confirms a pending payment and leads back to the products. */
export function ResultStep() {
  const dispatch = useAppDispatch();
  const { t, failure } = useI18n();
  const transaction = useAppSelector(selectTransaction);
  const status = useAppSelector(selectTransactionStatus);
  const error = useAppSelector(selectTransactionError);
  const step = useAppSelector((state) => state.checkout.step);
  const transactionId = useAppSelector((state) => state.checkout.transactionId);
  const delivery = useAppSelector((state) => state.checkout.delivery);

  const [polls, setPolls] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_AFTER_S);
  const [stayed, setStayed] = useState(false);

  const hasTransaction = Boolean(transaction);
  const paymentStatus = transaction?.status;

  function back() {
    cardVault.clear();
    dispatch(resetCheckout());
  }

  // After a refresh the screen has only the saved id: ask the server what became of it.
  useEffect(() => {
    // Once the customer has left this step (for instance to try another card) there is nothing to do.
    if (step !== 'RESULT' || hasTransaction) return;
    if (transactionId) void dispatch(refreshTransaction());
    else dispatch(resetCheckout());
  }, [dispatch, step, hasTransaction, transactionId]);

  // A payment still pending is asked about every few seconds, a limited number of times.
  const waitedTooLong = paymentStatus === 'PENDING' && polls >= MAX_POLLS;
  useEffect(() => {
    if (paymentStatus !== 'PENDING' || polls >= MAX_POLLS) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      await dispatch(refreshTransaction());
      if (!cancelled) setPolls((count) => count + 1);
    }, POLL_EVERY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dispatch, paymentStatus, polls]);

  // Only an approved payment leaves by itself; the customer can stay to keep the reference.
  const redirecting = paymentStatus === 'APPROVED' && !stayed;
  useEffect(() => {
    if (!redirecting) return;
    const timer = setInterval(() => setSecondsLeft((left) => left - 1), 1000);
    return () => clearInterval(timer);
  }, [redirecting]);
  useEffect(() => {
    if (redirecting && secondsLeft <= 0) {
      cardVault.clear();
      dispatch(resetCheckout());
    }
  }, [dispatch, redirecting, secondsLeft]);

  if (!transaction) {
    return (
      <div className="wrap">
        {status === 'failed' ? (
          <section className="result result--bad">
            <h1 className="result__title">{t('We could not load your order')}</h1>
            <p className="result__lead" role="alert">
              {error ? failure(error) : ''}
            </p>
            <div className="result__actions">
              {error?.code !== 'TRANSACTION_NOT_FOUND' && (
                <button
                  className="btn btn--primary"
                  type="button"
                  onClick={() => void dispatch(refreshTransaction())}
                >
                  {t('Try again')}
                </button>
              )}
              <button className="btn btn--secondary" type="button" onClick={back}>
                {t('Back to products')}
              </button>
            </div>
          </section>
        ) : (
          <p className="result__loading" role="status">
            {t('Loading your order…')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="wrap">
      <ResultView
        transaction={transaction}
        delivery={delivery}
        redirectIn={redirecting ? Math.max(secondsLeft, 0) : null}
        waitedTooLong={waitedTooLong}
        onBack={back}
        onRetry={() => {
          cardVault.clear();
          dispatch(editCheckout());
        }}
        onCheckAgain={() => {
          setPolls(0);
          void dispatch(refreshTransaction());
        }}
        onStay={() => setStayed(true)}
      />
    </div>
  );
}
