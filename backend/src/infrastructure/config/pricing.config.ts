import type { PricingConfig } from '../../application/shared/pricing-config';
import { Money } from '../../domain/money/money';
import type { EnvironmentVariables } from './env.validation';

function fee(cents: number, name: string): Money {
  const money = Money.fromCents(cents);
  if (!money.ok) throw new Error(`Invalid ${name}: ${money.error.message}`);
  return money.value;
}

export function buildPricingConfig(
  env: Pick<
    EnvironmentVariables,
    'BASE_FEE_CENTS' | 'DELIVERY_FEE_CENTS' | 'MAX_ORDER_QUANTITY'
  >,
): PricingConfig {
  return {
    baseFee: fee(env.BASE_FEE_CENTS, 'BASE_FEE_CENTS'),
    deliveryFee: fee(env.DELIVERY_FEE_CENTS, 'DELIVERY_FEE_CENTS'),
    maxQuantityPerOrder: env.MAX_ORDER_QUANTITY,
  };
}
