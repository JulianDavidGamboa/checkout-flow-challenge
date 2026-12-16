import { Money } from '../money/money';
import type { DomainError } from '../shared/domain-error';
import { andThen, ok } from '../shared/result';
import type { Result } from '../shared/result';

export interface PricingInput {
  unitPrice: Money;
  quantity: number;
  baseFee: Money;
  deliveryFee: Money;
}

export interface Amounts {
  product: Money;
  baseFee: Money;
  deliveryFee: Money;
  total: Money;
}

/** Server-side source of truth for what a customer pays. Fees are always applied. */
export function calculateAmounts(
  input: PricingInput,
): Result<Amounts, DomainError> {
  const { baseFee, deliveryFee } = input;

  return andThen(input.unitPrice.multiply(input.quantity), (product) =>
    andThen(product.add(baseFee), (withBase) =>
      andThen(withBase.add(deliveryFee), (total) =>
        ok({ product, baseFee, deliveryFee, total }),
      ),
    ),
  );
}
