import type { ProviderStatus } from '../ports/payment-gateway';
import type {
  SettledOutcome,
  TransactionRepository,
} from '../ports/transaction.repository';

export const STOCK_LOST_REASON = 'STOCK_UNAVAILABLE_AFTER_PAYMENT';

/** VOIDED and anything we do not recognise are never treated as a successful payment. */
export function toFinalProviderStatus(raw: string): ProviderStatus {
  return raw === 'APPROVED' || raw === 'DECLINED' || raw === 'PENDING'
    ? raw
    : 'ERROR';
}

/**
 * Persists a final provider answer. Shared by the synchronous pay flow and the webhook so both
 * apply exactly the same rules, and whichever arrives second finds the work already done.
 * `status` must not be PENDING.
 */
export async function settleFromProvider(
  transactions: TransactionRepository,
  transactionId: string,
  provider: { status: ProviderStatus; message: string | null },
): Promise<SettledOutcome> {
  if (provider.status === 'APPROVED') {
    const settlement = await transactions.settleApproved(
      transactionId,
      provider.status,
    );
    if (settlement.kind !== 'STOCK_UNAVAILABLE') {
      return {
        transaction: settlement.transaction,
        deliveryId: settlement.deliveryId,
      };
    }
    // The customer paid but the last unit is gone. Never oversell: record it for manual refund.
    return transactions.settleUnsuccessful(transactionId, {
      status: 'ERROR',
      providerStatus: provider.status,
      failureReason: STOCK_LOST_REASON,
    });
  }
  return transactions.settleUnsuccessful(transactionId, {
    status: provider.status === 'DECLINED' ? 'DECLINED' : 'ERROR',
    providerStatus: provider.status,
    failureReason: provider.message,
  });
}
