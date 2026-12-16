import type { Product } from '../features/products/types';
import type { ProductsApi } from '../features/products/api/productsApi';

export const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Wireless Headphones',
  description: 'Over-ear, 30 hour battery.',
  imageUrl: 'https://images.test/headphones.jpg',
  priceCents: 18990000,
  currency: 'COP',
  stock: 12,
  ...overrides,
});

/** Scripted ProductsApi: each call to list() consumes the next queued outcome. */
export class FakeProductsApi implements ProductsApi {
  readonly outcomes: (Product[] | Error)[] = [];
  calls = 0;
  signals: (AbortSignal | undefined)[] = [];

  list(signal?: AbortSignal): Promise<Product[]> {
    this.calls += 1;
    this.signals.push(signal);
    const next = this.outcomes.length > 1 ? this.outcomes.shift() : this.outcomes[0];
    if (next === undefined) return Promise.resolve([]);
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  }
}
