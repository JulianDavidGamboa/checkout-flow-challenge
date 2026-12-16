import { useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/components/CheckoutModal';
import { CheckoutPlaceholder } from './features/checkout/CheckoutPlaceholder';
import { selectCheckoutStep } from './features/checkout/checkoutSlice';
import { ProductsPage } from './features/products/ProductsPage';

function App() {
  const step = useAppSelector(selectCheckoutStep);
  const modalOpen = step === 'CARD_DELIVERY';

  if (step === 'SUMMARY' || step === 'RESULT') {
    return (
      <main>
        <CheckoutPlaceholder />
      </main>
    );
  }

  return (
    <>
      {/* The catalogue stays behind the modal; inert keeps keyboard and screen readers out of it. */}
      <main inert={modalOpen}>
        <ProductsPage />
      </main>
      {modalOpen && <CheckoutModal />}
    </>
  );
}

export default App;
