import type { Product } from './types';
import type { MessageKey } from '../../shared/i18n/es';

/** At or below this many units the card says exactly how many are left. */
export const LOW_STOCK_AT = 3;

export function stockLabel(
  stock: number,
  t: (key: MessageKey, params?: Record<string, number>) => string,
): string | null {
  if (stock <= 0) return null;
  if (stock === 1) return t('Last unit');
  if (stock <= LOW_STOCK_AT) return t('Only {n} left', { n: stock });
  return t('{n} in stock', { n: stock });
}

/** Up to two initials, so a product whose picture failed still has a recognizable tile. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'name';

export const SORT_KEYS: readonly SortKey[] = ['featured', 'price-asc', 'price-desc', 'name'];

/** Lower case and no accents, so "ergonomico" finds "Ergonómico". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** What the shopper sees: the products that match the search, in the chosen order. Never mutates its input. */
export function visibleProducts(products: Product[], query: string, sort: SortKey): Product[] {
  const needle = fold(query.trim());
  const matching = needle
    ? products.filter((p) => fold(`${p.name} ${p.description}`).includes(needle))
    : [...products];

  switch (sort) {
    case 'price-asc':
      return matching.sort((a, b) => a.priceCents - b.priceCents);
    case 'price-desc':
      return matching.sort((a, b) => b.priceCents - a.priceCents);
    case 'name':
      return matching.sort((a, b) => a.name.localeCompare(b.name));
    default:
      return matching;
  }
}
