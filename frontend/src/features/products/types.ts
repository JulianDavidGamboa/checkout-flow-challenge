export interface Product {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  /** Unit price in minor units (COP cents). */
  priceCents: number;
  currency: string;
  stock: number;
}
