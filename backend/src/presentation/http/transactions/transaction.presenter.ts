import type { Transaction } from '../../../domain/transaction/transaction';

export interface TransactionResponse {
  id: string;
  reference: string;
  status: string;
  productId: string;
  quantity: number;
  currency: string;
  amounts: {
    productCents: number;
    baseFeeCents: number;
    deliveryFeeCents: number;
    totalCents: number;
  };
  createdAt: string;
}

/** Deliberately omits customer and address data: the client already holds it. */
export const presentTransaction = (tx: Transaction): TransactionResponse => ({
  id: tx.id,
  reference: tx.reference,
  status: tx.status,
  productId: tx.productId,
  quantity: tx.quantity,
  currency: tx.currency,
  amounts: {
    productCents: tx.amounts.product.cents,
    baseFeeCents: tx.amounts.baseFee.cents,
    deliveryFeeCents: tx.amounts.deliveryFee.cents,
    totalCents: tx.amounts.total.cents,
  },
  createdAt: tx.createdAt.toISOString(),
});

export interface PaymentResponse extends TransactionResponse {
  /** Set only for APPROVED payments. */
  deliveryId: string | null;
}

export const presentPayment = (outcome: {
  transaction: Transaction;
  deliveryId: string | null;
}): PaymentResponse => ({
  ...presentTransaction(outcome.transaction),
  deliveryId: outcome.deliveryId,
});
