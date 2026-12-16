import { Railway } from '../../domain/shared/railway';
import { err, mapErr, ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { Transaction } from '../../domain/transaction/transaction';
import type { CustomerRepository } from '../ports/customer.repository';
import type {
  PaymentGateway,
  ProviderTransaction,
} from '../ports/payment-gateway';
import type { ProductRepository } from '../ports/product.repository';
import type {
  SettledOutcome,
  TransactionRepository,
} from '../ports/transaction.repository';
import { awaitFinalStatus, defaultSleep } from '../services/await-final-status';
import type { PollOptions, Sleep } from '../services/await-final-status';
import {
  applicationError,
  fromGatewayError,
} from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';

export interface PayTransactionInput {
  transactionId: string;
  cardToken: string;
  acceptanceToken: string;
  personalDataAuthToken: string;
  installments: number;
}

export interface PaymentSettings {
  poll: PollOptions;
  /** A payment claim older than this is considered abandoned and may be retaken. */
  claimTtlMs: number;
}

/** `transaction.status === 'PENDING'` means the provider has not given a final answer yet. */
export type PaymentOutcome = SettledOutcome;

/** Where the pipeline stands after the charge step. */
type Progress =
  | { kind: 'CHARGED'; transaction: Transaction; providerId: string }
  | { kind: 'DONE'; outcome: PaymentOutcome };

export const PAYMENT_SETTINGS = Symbol('PaymentSettings');

const STOCK_LOST_REASON = 'STOCK_UNAVAILABLE_AFTER_PAYMENT';

/**
 * Pays an open transaction. Safe to call repeatedly:
 * - a finished transaction is replayed from storage, the provider is never called again;
 * - concurrent calls are serialized by an atomic claim, so only one of them charges;
 * - a charge that is already registered is resumed (polling), never repeated.
 * Pipeline: load -> (replay | stock check -> claim -> charge) -> poll -> settle.
 */
export class PayTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly customers: CustomerRepository,
    private readonly products: ProductRepository,
    private readonly gateway: PaymentGateway,
    private readonly settings: PaymentSettings,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  execute(
    input: PayTransactionInput,
  ): AsyncResult<PaymentOutcome, ApplicationError> {
    return Railway.from(this.load(input.transactionId))
      .then((tx) =>
        tx.status === 'PENDING' ? this.charge(tx, input) : this.replay(tx),
      )
      .then((progress) => this.settle(progress))
      .run();
  }

  private async load(id: string): AsyncResult<Transaction, ApplicationError> {
    const tx = await this.transactions.findById(id);
    return tx
      ? ok(tx)
      : err(
          applicationError(
            'TRANSACTION_NOT_FOUND',
            `Transaction ${id} was not found`,
          ),
        );
  }

  private async replay(
    tx: Transaction,
  ): AsyncResult<Progress, ApplicationError> {
    const deliveryId = await this.transactions.findDeliveryId(tx.id);
    return ok({ kind: 'DONE', outcome: { transaction: tx, deliveryId } });
  }

  /** Charges once, or resumes a charge that already exists. */
  private async charge(
    tx: Transaction,
    input: PayTransactionInput,
  ): AsyncResult<Progress, ApplicationError> {
    if (tx.providerTransactionId) {
      return ok({
        kind: 'CHARGED',
        transaction: tx,
        providerId: tx.providerTransactionId,
      });
    }

    if (
      !(await this.transactions.claimForPayment(
        tx.id,
        this.settings.claimTtlMs,
      ))
    ) {
      return this.afterLostClaim(tx.id);
    }

    const charged = await this.stockAndCharge(tx, input);
    if (!charged.ok) {
      await this.transactions.releasePaymentClaim(tx.id);
      return charged;
    }
    await this.transactions.attachProviderTransaction(tx.id, charged.value.id);
    return ok({
      kind: 'CHARGED',
      transaction: tx,
      providerId: charged.value.id,
    });
  }

  /** Another request holds the claim: join its result if it is ready, otherwise ask to retry. */
  private async afterLostClaim(
    id: string,
  ): AsyncResult<Progress, ApplicationError> {
    const fresh = await this.transactions.findById(id);
    if (fresh?.providerTransactionId) {
      return ok({
        kind: 'CHARGED',
        transaction: fresh,
        providerId: fresh.providerTransactionId,
      });
    }
    if (fresh && fresh.status !== 'PENDING') return this.replay(fresh);
    return err(
      applicationError(
        'PAYMENT_IN_PROGRESS',
        'This payment is already being processed',
      ),
    );
  }

  private stockAndCharge(
    tx: Transaction,
    input: PayTransactionInput,
  ): AsyncResult<ProviderTransaction, ApplicationError> {
    return Railway.from<Transaction, ApplicationError>(Promise.resolve(ok(tx)))
      .then((t) => this.ensureStock(t))
      .then((t) => this.customerEmail(t))
      .then(async ({ transaction, email }) =>
        mapErr(
          await this.gateway.charge({
            reference: transaction.reference,
            amount: transaction.amounts.total,
            currency: transaction.currency,
            customerEmail: email,
            cardToken: input.cardToken,
            installments: input.installments,
            acceptanceToken: input.acceptanceToken,
            personalDataAuthToken: input.personalDataAuthToken,
          }),
          fromGatewayError,
        ),
      )
      .run();
  }

  private async ensureStock(
    tx: Transaction,
  ): AsyncResult<Transaction, ApplicationError> {
    const product = await this.products.findById(tx.productId);
    if (!product) {
      return err(
        applicationError(
          'PRODUCT_NOT_FOUND',
          `Product ${tx.productId} was not found`,
        ),
      );
    }
    return product.stock >= tx.quantity
      ? ok(tx)
      : err(
          applicationError(
            'STOCK_INSUFFICIENT',
            `Only ${product.stock} unit(s) available, ${tx.quantity} requested`,
          ),
        );
  }

  private async customerEmail(
    tx: Transaction,
  ): AsyncResult<
    { transaction: Transaction; email: string },
    ApplicationError
  > {
    const customer = await this.customers.findById(tx.customerId);
    return customer
      ? ok({ transaction: tx, email: customer.email })
      : err(
          applicationError(
            'INVALID_STATE',
            `Customer ${tx.customerId} was not found`,
          ),
        );
  }

  private async settle(
    progress: Progress,
  ): AsyncResult<PaymentOutcome, ApplicationError> {
    if (progress.kind === 'DONE') return ok(progress.outcome);

    const polled = await awaitFinalStatus(
      this.gateway,
      progress.providerId,
      this.settings.poll,
      this.sleep,
    );
    // Unknown or slow: keep it PENDING. The provider transaction id is stored, so a retry
    // resumes polling and the webhook can reconcile.
    if (!polled.ok || polled.value.status === 'PENDING')
      return this.pending(progress.transaction);

    return ok(await this.persistFinal(progress.transaction, polled.value));
  }

  private async pending(
    tx: Transaction,
  ): AsyncResult<PaymentOutcome, ApplicationError> {
    const fresh = (await this.transactions.findById(tx.id)) ?? tx;
    return ok({ transaction: fresh, deliveryId: null });
  }

  private async persistFinal(
    tx: Transaction,
    provider: ProviderTransaction,
  ): Promise<PaymentOutcome> {
    if (provider.status === 'APPROVED') {
      const settlement = await this.transactions.settleApproved(
        tx.id,
        provider.status,
      );
      if (settlement.kind !== 'STOCK_UNAVAILABLE') {
        return {
          transaction: settlement.transaction,
          deliveryId: settlement.deliveryId,
        };
      }
      // The customer paid but the last unit is gone. Never oversell: record it for manual refund.
      return this.transactions.settleUnsuccessful(tx.id, {
        status: 'ERROR',
        providerStatus: provider.status,
        failureReason: STOCK_LOST_REASON,
      });
    }
    return this.transactions.settleUnsuccessful(tx.id, {
      status: provider.status === 'DECLINED' ? 'DECLINED' : 'ERROR',
      providerStatus: provider.status,
      failureReason: provider.statusMessage,
    });
  }
}
