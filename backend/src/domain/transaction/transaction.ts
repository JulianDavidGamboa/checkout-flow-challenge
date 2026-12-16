import type { Amounts } from '../pricing/calculate-amounts';
import type { TransactionStatus } from './transaction-status';

export interface DeliveryAddress {
  readonly address: string;
  readonly city: string;
  readonly region: string;
  readonly notes: string;
}

export interface Transaction {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly amounts: Amounts;
  readonly currency: string;
  readonly status: TransactionStatus;
  readonly providerTransactionId: string | null;
  readonly failureReason: string | null;
  readonly delivery: DeliveryAddress;
  readonly createdAt: Date;
}

/** Data needed to open a transaction; the store assigns id, PENDING status and timestamps. */
export type NewTransaction = Pick<
  Transaction,
  | 'reference'
  | 'productId'
  | 'customerId'
  | 'quantity'
  | 'amounts'
  | 'currency'
  | 'delivery'
>;
