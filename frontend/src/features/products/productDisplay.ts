/** At or below this many units the card says exactly how many are left. */
export const LOW_STOCK_AT = 3;

export function stockLabel(stock: number): string | null {
  if (stock <= 0) return null;
  if (stock === 1) return 'Last unit';
  if (stock <= LOW_STOCK_AT) return `Only ${stock} left`;
  return `${stock} in stock`;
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
