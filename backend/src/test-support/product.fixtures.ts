import { Money } from '../domain/money/money';
import type { Product } from '../domain/product/product';
import type { ProductRepository } from '../application/ports/product.repository';

export const PRODUCT_ID = '3f1c2a9e-5b7d-4c1a-9a43-0d6f8e2b7a10';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  const price = Money.fromCents(18990000);
  if (!price.ok) throw new Error('invalid fixture price');
  return {
    id: PRODUCT_ID,
    name: 'Wireless Headphones',
    description: 'Over-ear, 30h battery',
    imageUrl: 'https://img.test/headphones.jpg',
    price: price.value,
    stock: 5,
    ...overrides,
  };
}

export class InMemoryProductRepository implements ProductRepository {
  private readonly products: Product[];

  constructor(products: Product[] = []) {
    this.products = [...products];
  }

  /** Mirrors `UPDATE ... SET stock = stock - n WHERE stock >= n`. */
  decrementIfAvailable(id: string, quantity: number): boolean {
    const index = this.products.findIndex((p) => p.id === id);
    if (index < 0 || this.products[index].stock < quantity) return false;
    this.products[index] = {
      ...this.products[index],
      stock: this.products[index].stock - quantity,
    };
    return true;
  }

  setStock(id: string, stock: number): void {
    const index = this.products.findIndex((p) => p.id === id);
    this.products[index] = { ...this.products[index], stock };
  }

  findAll(): Promise<Product[]> {
    return Promise.resolve(this.products);
  }

  findById(id: string): Promise<Product | null> {
    return Promise.resolve(this.products.find((p) => p.id === id) ?? null);
  }
}
