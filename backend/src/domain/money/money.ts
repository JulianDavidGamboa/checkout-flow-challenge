import { domainError } from '../shared/domain-error';
import type { DomainError } from '../shared/domain-error';
import { err, ok } from '../shared/result';
import type { Result } from '../shared/result';

export const CURRENCY = 'COP';

/** Immutable amount in minor units (cents). Floats never enter the domain. */
export class Money {
  private constructor(readonly cents: number) {}

  static fromCents(cents: number): Result<Money, DomainError> {
    if (!Number.isSafeInteger(cents) || cents < 0) {
      return err(
        domainError(
          'INVALID_MONEY',
          'Amount must be a non-negative safe integer of cents',
        ),
      );
    }
    return ok(new Money(cents));
  }

  static zero(): Money {
    return new Money(0);
  }

  add(other: Money): Result<Money, DomainError> {
    return Money.fromCents(this.cents + other.cents);
  }

  multiply(quantity: number): Result<Money, DomainError> {
    if (!Number.isInteger(quantity) || quantity < 1) {
      return err(
        domainError('INVALID_QUANTITY', 'Quantity must be a positive integer'),
      );
    }
    return Money.fromCents(this.cents * quantity);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }
}
