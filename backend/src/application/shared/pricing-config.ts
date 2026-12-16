import type { Money } from '../../domain/money/money';

export interface PricingConfig {
  readonly baseFee: Money;
  readonly deliveryFee: Money;
  readonly maxQuantityPerOrder: number;
}

export const PRICING_CONFIG = Symbol('PricingConfig');
