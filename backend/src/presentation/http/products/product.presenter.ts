import { CURRENCY } from '../../../domain/money/money';
import type { Product } from '../../../domain/product/product';

export interface ProductResponse {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  priceCents: number;
  currency: string;
  stock: number;
}

export const presentProduct = (product: Product): ProductResponse => ({
  id: product.id,
  name: product.name,
  description: product.description,
  imageUrl: product.imageUrl,
  priceCents: product.price.cents,
  currency: CURRENCY,
  stock: product.stock,
});
