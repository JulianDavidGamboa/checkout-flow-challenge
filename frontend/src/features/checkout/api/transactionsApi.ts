import { ApiError, getJson, postJson } from '../../../shared/api/http';
import type { Transaction, TransactionStatus } from '../types';

export interface CreateTransactionInput {
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string; notes: string };
}

export interface PayInput {
  cardToken: string;
  acceptanceToken: string;
  personalDataAuthToken: string;
  installments: number;
}

export interface TransactionsApi {
  create(input: CreateTransactionInput, signal?: AbortSignal): Promise<Transaction>;
  get(id: string, signal?: AbortSignal): Promise<Transaction>;
  /** Idempotent on the server: repeating it never charges twice. 202 (still pending) is an answer. */
  pay(id: string, input: PayInput, signal?: AbortSignal): Promise<Transaction>;
}

const STATUSES: readonly TransactionStatus[] = ['PENDING', 'APPROVED', 'DECLINED', 'ERROR'];
const isInteger = (value: unknown): value is number => Number.isInteger(value);

function isTransaction(value: unknown): value is Transaction {
  if (typeof value !== 'object' || value === null) return false;
  const tx = value as Record<string, unknown>;
  const amounts = tx.amounts as Record<string, unknown> | null | undefined;
  return (
    typeof tx.id === 'string' &&
    typeof tx.reference === 'string' &&
    typeof tx.productId === 'string' &&
    typeof tx.currency === 'string' &&
    typeof tx.status === 'string' &&
    STATUSES.includes(tx.status as TransactionStatus) &&
    isInteger(tx.quantity) &&
    typeof amounts === 'object' &&
    amounts !== null &&
    isInteger(amounts.productCents) &&
    isInteger(amounts.baseFeeCents) &&
    isInteger(amounts.deliveryFeeCents) &&
    isInteger(amounts.totalCents)
  );
}

function parse(body: unknown): Transaction {
  if (!isTransaction(body)) throw new ApiError(200, 'The server sent an unexpected response');
  return body;
}

export function createTransactionsApi(
  baseUrl: string,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): TransactionsApi {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async create(input, signal) {
      return parse(await postJson(`${root}/transactions`, input, fetchFn, signal));
    },
    async pay(id, input, signal) {
      return parse(
        await postJson(
          `${root}/transactions/${encodeURIComponent(id)}/pay`,
          input,
          fetchFn,
          signal,
        ),
      );
    },
    async get(id, signal) {
      return parse(
        await getJson(`${root}/transactions/${encodeURIComponent(id)}`, fetchFn, signal),
      );
    },
  };
}
