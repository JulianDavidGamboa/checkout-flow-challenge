import type { Money } from '../money/money';

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly imageUrl: string;
  readonly price: Money;
  readonly stock: number;
}
