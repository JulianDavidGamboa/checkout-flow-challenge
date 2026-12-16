import type {
  NewTransaction,
  Transaction,
} from '../../domain/transaction/transaction';

export interface TransactionRepository {
  createPending(input: NewTransaction): Promise<Transaction>;
  findById(id: string): Promise<Transaction | null>;
}

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');
