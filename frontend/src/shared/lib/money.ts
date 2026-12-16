/**
 * Display only. Amounts travel and are stored as integer minor units (cents); the division by 100
 * happens here, at the last moment, and never feeds back into any calculation.
 */
export function formatMoney(cents: number, currency: string): string {
  const hasCents = cents % 100 !== 0;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
    useGrouping: 'always',
  }).format(cents / 100);
}
