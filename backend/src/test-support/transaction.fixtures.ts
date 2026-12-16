import { randomUUID } from 'crypto';
import type { CustomerRepository } from '../application/ports/customer.repository';
import type { ReferenceGenerator } from '../application/ports/reference-generator';
import type {
  ApprovedSettlement,
  SettledOutcome,
  TransactionRepository,
  UnsuccessfulOutcome,
} from '../application/ports/transaction.repository';
import type { PricingConfig } from '../application/shared/pricing-config';
import type { Customer, CustomerInput } from '../domain/customer/customer';
import { Money } from '../domain/money/money';
import type {
  NewTransaction,
  Transaction,
} from '../domain/transaction/transaction';
import type { InMemoryProductRepository } from './product.fixtures';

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

  findById(id: string): Promise<Customer | null> {
    return Promise.resolve(this.customers.find((c) => c.id === id) ?? null);
  }
}

/** Mirrors the conditional-update semantics of the Prisma adapter. */
export class InMemoryTransactionRepository implements TransactionRepository {
  readonly transactions: Transaction[] = [];
  readonly deliveries = new Map<string, string>();
  readonly claims = new Map<string, number>();
  now = () => Date.now();

  constructor(private readonly products?: InMemoryProductRepository) {}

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

  findByReference(reference: string): Promise<Transaction | null> {
    return Promise.resolve(
      this.transactions.find((t) => t.reference === reference) ?? null,
    );
  }

  claimForPayment(id: string, staleAfterMs: number): Promise<boolean> {
    const tx = this.transactions.find((t) => t.id === id);
    const startedAt = this.claims.get(id);
    const free =
      startedAt === undefined || this.now() - startedAt > staleAfterMs;
    if (
      !tx ||
      tx.status !== 'PENDING' ||
      tx.providerTransactionId !== null ||
      !free
    ) {
      return Promise.resolve(false);
    }
    this.claims.set(id, this.now());
    return Promise.resolve(true);
  }

  releasePaymentClaim(id: string): Promise<void> {
    const tx = this.transactions.find((t) => t.id === id);
    if (tx?.providerTransactionId === null) this.claims.delete(id);
    return Promise.resolve();
  }

  attachProviderTransaction(
    id: string,
    providerTransactionId: string,
  ): Promise<void> {
    this.update(id, { providerTransactionId });
    return Promise.resolve();
  }

  settleApproved(id: string): Promise<ApprovedSettlement> {
    const tx = this.transactions.find((t) => t.id === id);
    if (!tx) throw new Error('unknown transaction');
    if (tx.status !== 'PENDING') {
      return Promise.resolve({
        kind: 'ALREADY_FINAL',
        transaction: tx,
        deliveryId: this.deliveries.get(id) ?? null,
      });
    }
    if (
      this.products &&
      !this.products.decrementIfAvailable(tx.productId, tx.quantity)
    ) {
      return Promise.resolve({ kind: 'STOCK_UNAVAILABLE' });
    }
    const transaction = this.update(id, { status: 'APPROVED' });
    const deliveryId = randomUUID();
    this.deliveries.set(id, deliveryId);
    return Promise.resolve({ kind: 'SETTLED', transaction, deliveryId });
  }

  settleUnsuccessful(
    id: string,
    outcome: UnsuccessfulOutcome,
  ): Promise<SettledOutcome> {
    const tx = this.transactions.find((t) => t.id === id);
    if (!tx) throw new Error('unknown transaction');
    if (tx.status !== 'PENDING') {
      return Promise.resolve({
        transaction: tx,
        deliveryId: this.deliveries.get(id) ?? null,
      });
    }
    const transaction = this.update(id, {
      status: outcome.status,
      failureReason: outcome.failureReason,
    });
    return Promise.resolve({ transaction, deliveryId: null });
  }

  findDeliveryId(transactionId: string): Promise<string | null> {
    return Promise.resolve(this.deliveries.get(transactionId) ?? null);
  }

  private update(id: string, patch: Partial<Transaction>): Transaction {
    const index = this.transactions.findIndex((t) => t.id === id);
    this.transactions[index] = { ...this.transactions[index], ...patch };
    return this.transactions[index];
  }
}
