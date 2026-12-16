import { useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/components/CheckoutModal';
import { SummaryStep } from './features/checkout/components/SummaryStep';
import { selectCheckoutStep } from './features/checkout/checkoutSlice';
import { ProductsPage } from './features/products/ProductsPage';
import { ResultStep } from './features/result/ResultStep';

function App() {
  const step = useAppSelector(selectCheckoutStep);
  const modalOpen = step === 'CARD_DELIVERY' || step === 'SUMMARY';

  if (step === 'RESULT') {
    return (
      <main>
        <ResultStep />
      </main>
    );
  }

  return (
    <>
      {/* The catalogue stays behind the modal; inert keeps keyboard and screen readers out of it. */}
      <main inert={modalOpen}>
        <ProductsPage />
      </main>
      {step === 'CARD_DELIVERY' && <CheckoutModal />}
      {step === 'SUMMARY' && <SummaryStep />}
    </>
  );
}

export default App;
