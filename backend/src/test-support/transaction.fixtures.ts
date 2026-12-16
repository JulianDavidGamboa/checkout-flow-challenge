import { randomUUID } from 'crypto';
import type { CustomerRepository } from '../application/ports/customer.repository';
import type { ReferenceGenerator } from '../application/ports/reference-generator';
import type { TransactionRepository } from '../application/ports/transaction.repository';
import type { PricingConfig } from '../application/shared/pricing-config';
import type { Customer, CustomerInput } from '../domain/customer/customer';
import { Money } from '../domain/money/money';
import type {
  NewTransaction,
  Transaction,
} from '../domain/transaction/transaction';

export const CUSTOMER_INPUT: CustomerInput = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '3001234567',
};

export const DELIVERY = {
  address: 'Calle 1 # 2-3',
  city: 'Bogota',
  region: 'Cundinamarca',
  notes: '',
};

const money = (cents: number): Money => {
  const result = Money.fromCents(cents);
  if (!result.ok) throw new Error('invalid fixture money');
  return result.value;
};

export const PRICING: PricingConfig = {
  baseFee: money(300000),
  deliveryFee: money(800000),
  maxQuantityPerOrder: 5,
};

export class FixedReferenceGenerator implements ReferenceGenerator {
  generate(): string {
    return 'REF-TEST-0001';
  }
}

export class InMemoryCustomerRepository implements CustomerRepository {
  readonly customers: Customer[] = [];

  upsertByEmail(
    input: CustomerInput,
  ): Promise<{ customer: Customer; created: boolean }> {
    const existing = this.customers.findIndex((c) => c.email === input.email);
    if (existing >= 0) {
      const customer = { ...this.customers[existing], ...input };
      this.customers[existing] = customer;
      return Promise.resolve({ customer, created: false });
    }
    const customer = { id: randomUUID(), ...input };
    this.customers.push(customer);
    return Promise.resolve({ customer, created: true });
  }
}

export class InMemoryTransactionRepository implements TransactionRepository {
  readonly transactions: Transaction[] = [];

  createPending(input: NewTransaction): Promise<Transaction> {
    const transaction: Transaction = {
      ...input,
      id: randomUUID(),
      status: 'PENDING',
      providerTransactionId: null,
      failureReason: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    this.transactions.push(transaction);
    return Promise.resolve(transaction);
  }

  findById(id: string): Promise<Transaction | null> {
    return Promise.resolve(this.transactions.find((t) => t.id === id) ?? null);
  }
}
