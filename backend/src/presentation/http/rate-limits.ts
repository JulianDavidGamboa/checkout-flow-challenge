/**
 * Per-route limits, tighter than the global 100 requests/minute per client.
 * Paying spends money, and acceptance/creation each cost a provider or database round trip.
 */
const perMinute = (limit: number) => ({ default: { limit, ttl: 60_000 } });

export const RATE_LIMITS = {
  pay: perMinute(10),
  acceptance: perMinute(20),
  createTransaction: perMinute(30),
} as const;
