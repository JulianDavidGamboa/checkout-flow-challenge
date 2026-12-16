import { useEffect } from 'react';
import { useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/components/CheckoutModal';
import { SummaryStep } from './features/checkout/components/SummaryStep';
import { selectCheckoutStep } from './features/checkout/checkoutSlice';
import type { CheckoutStep } from './features/checkout/checkoutSlice';
import { ProductsPage } from './features/products/ProductsPage';
import { ResultStep } from './features/result/ResultStep';
import { useI18n } from './shared/i18n/i18n';
import type { MessageKey } from './shared/i18n/es';
import { SkipLink, STORE_NAME, StoreFooter, StoreHeader } from './shared/ui/StoreChrome';

/** The tab title follows the step, so a screen reader announces where the customer now is. */
const STEP_TITLES: Record<CheckoutStep, MessageKey> = {
  PRODUCT: 'Desk gear',
  CARD_DELIVERY: 'Card and delivery',
  SUMMARY: 'Order summary',
  RESULT: 'Payment result',
};

function App() {
  const { t } = useI18n();
  const step = useAppSelector(selectCheckoutStep);
  const modalOpen = step === 'CARD_DELIVERY' || step === 'SUMMARY';

  useEffect(() => {
    document.title = `${t(STEP_TITLES[step])} · ${STORE_NAME}`;
  }, [step, t]);

  return (
    <>
      <SkipLink />
      {/* While a dialog is open everything behind it is inert: out of the tab order and out of
          the screen reader's reach, on top of the dialog's own focus trap. */}
      <StoreHeader inert={modalOpen} />
      <main id="main" tabIndex={-1} inert={modalOpen}>
        {step === 'RESULT' ? <ResultStep /> : <ProductsPage />}
      </main>
      <StoreFooter inert={modalOpen} />
      {step === 'CARD_DELIVERY' && <CheckoutModal />}
      {step === 'SUMMARY' && <SummaryStep />}
    </>
  );
}

export default App;
