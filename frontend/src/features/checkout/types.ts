export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'ERROR';

/** What the server answers for a transaction. Money is always integer cents. */
export interface Transaction {
  id: string;
  reference: string;
  status: TransactionStatus;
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
  deliveryId?: string | null;
}
