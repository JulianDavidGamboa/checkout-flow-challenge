import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { useI18n } from '../../../shared/i18n/i18n';
import { Modal } from '../../../shared/ui/Modal';
import { ConsentChecks } from '../../payment/components/ConsentChecks';
import {
  acceptPersonalData,
  acceptTerms,
  fetchAcceptance,
  selectAccepted,
  selectAcceptance,
  selectAttempt,
  submitPayment,
} from '../../payment/paymentSlice';
import { selectProducts } from '../../products/productsSlice';
import { cardVault } from '../card/cardVault';
import { cancelCheckout, editCheckout } from '../checkoutSlice';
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
const isFinal = (code: string | null | undefined) => Boolean(code && FINAL_ERRORS.has(code));

/** Container for step 3: the server's amounts, the two acceptances and the payment itself. */
export function SummaryStep() {
  const dispatch = useAppDispatch();
  const { t, failure } = useI18n();
  const transaction = useAppSelector(selectTransaction);
  const status = useAppSelector(selectTransactionStatus);
  const error = useAppSelector(selectTransactionError);
  const acceptance = useAppSelector(selectAcceptance);
  const accepted = useAppSelector(selectAccepted);
  const attempt = useAppSelector(selectAttempt);
  const delivery = useAppSelector((state) => state.checkout.delivery);
  const productId = useAppSelector((state) => state.checkout.productId);
  const product = useAppSelector(selectProducts).find((item) => item.id === productId);

  useEffect(() => {
    void dispatch(openTransaction());
    void dispatch(fetchAcceptance());
  }, [dispatch]);

  function cancel() {
    cardVault.clear();
    dispatch(cancelCheckout());
  }

  if (transaction && status !== 'failed') {
    const paying = attempt.status === 'paying';
    const cardMissing = !cardVault.has();
    const canPay =
      acceptance.status === 'ready' &&
      accepted.terms &&
      accepted.personalData &&
      !isFinal(attempt.error?.code);

    return (
      <SummaryBackdrop
        transaction={transaction}
        productName={product?.name}
        delivery={delivery}
        onCancel={cancel}
        onPay={() => void dispatch(submitPayment())}
        canPay={canPay}
        paying={paying}
        error={attempt.error ? failure(attempt.error) : null}
        cardMissing={cardMissing}
        onEnterCard={() => dispatch(editCheckout())}
        consent={
          acceptance.status === 'ready' && acceptance.tokens ? (
            <ConsentChecks
              termsUrl={acceptance.tokens.acceptanceToken.permalink}
              personalDataUrl={acceptance.tokens.personalDataAuth.permalink}
              termsChecked={accepted.terms}
              personalDataChecked={accepted.personalData}
              onTermsChange={(checked) => dispatch(acceptTerms(checked))}
              onPersonalDataChange={(checked) => dispatch(acceptPersonalData(checked))}
            />
          ) : acceptance.status === 'failed' ? (
            <div className="summary__retry">
              <p className="summary__error" role="alert">
                {failure({ message: acceptance.error ?? '', code: null })}
              </p>
              <button
                className="btn btn--secondary"
                type="button"
                onClick={() => void dispatch(fetchAcceptance())}
              >
                {t('Try again')}
              </button>
            </div>
          ) : (
            <p className="summary__wait" role="status">
              {t('Loading the terms…')}
            </p>
          )
        }
      />
    );
  }

  return (
    <Modal titleId="summary-title" variant="sheet" onClose={cancel}>
      <div className="summary">
        <header className="summary__header">
          <h2 className="summary__title" id="summary-title">
            {t('Order summary')}
          </h2>
        </header>
        <div className="summary__body">
          {error ? (
            <p className="summary__error" role="alert">
              {failure(error)}
            </p>
          ) : (
            <p className="summary__wait" role="status">
              {t('Preparing your order…')}
            </p>
          )}
        </div>
        {error && (
          <footer className="summary__footer">
            <button className="btn btn--secondary" type="button" onClick={cancel}>
              {t('Back to products')}
            </button>
            {!isFinal(error.code) && (
              <button
                className="btn btn--primary"
                type="button"
                onClick={() => void dispatch(openTransaction())}
              >
                {t('Try again')}
              </button>
            )}
          </footer>
        )}
      </div>
    </Modal>
  );
}
