import { ApiError } from '../shared/api/http';
import type {
  CreateTransactionInput,
  TransactionsApi,
} from '../features/checkout/api/transactionsApi';
import type { Transaction } from '../features/checkout/types';

export function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1',
    reference: 'ref-1',
    status: 'PENDING',
    productId: 'p-1',
    quantity: 1,
    currency: 'COP',
    amounts: {
      productCents: 18990000,
      baseFeeCents: 300000,
      deliveryFeeCents: 800000,
      totalCents: 20090000,
    },
    createdAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

/** Scripted stand-in for the network: queue a Transaction (success) or an Error per call. */
export class FakeTransactionsApi implements TransactionsApi {
  createOutcomes: Array<Transaction | Error> = [];
  getOutcomes: Array<Transaction | Error> = [];
  created: CreateTransactionInput[] = [];
  fetched: string[] = [];
  /** When set, create() waits for it, so a test can hold a request in flight. */
  gate: Promise<void> | null = null;

  async create(input: CreateTransactionInput): Promise<Transaction> {
    this.created.push(input);
    if (this.gate) await this.gate;
    return settle(this.createOutcomes);
  }

  get(id: string): Promise<Transaction> {
    this.fetched.push(id);
    return settle(this.getOutcomes);
  }
}

function settle(queue: Array<Transaction | Error>): Promise<Transaction> {
  const next = queue.length > 1 ? queue.shift() : queue[0];
  if (next === undefined) return Promise.reject(new ApiError(500, 'No outcome queued'));
  return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
}
