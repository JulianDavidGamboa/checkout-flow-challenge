import { useAppSelector } from './app/hooks';
import { CheckoutPlaceholder } from './features/checkout/CheckoutPlaceholder';
import { selectCheckoutStep } from './features/checkout/checkoutSlice';
import { ProductsPage } from './features/products/ProductsPage';

function App() {
  const step = useAppSelector(selectCheckoutStep);

  return <main>{step === 'PRODUCT' ? <ProductsPage /> : <CheckoutPlaceholder />}</main>;
}

export default App;
