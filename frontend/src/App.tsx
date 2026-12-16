import { useAppSelector } from './app/hooks';
import { selectCheckoutStep } from './features/checkout/checkoutSlice';

function App() {
  const step = useAppSelector(selectCheckoutStep);

  return (
    <main className="app">
      <h1>Checkout</h1>
      <p data-testid="current-step">{step}</p>
    </main>
  );
}

export default App;
