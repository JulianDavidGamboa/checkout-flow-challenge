import { Injectable } from '@nestjs/common';
import type {
  ApprovedSettlement,
  SettledOutcome,
  TransactionRepository,
  UnsuccessfulOutcome,
} from '../../application/ports/transaction.repository';
import { Money } from '../../domain/money/money';
import type {
  NewTransaction,
  Transaction,
} from '../../domain/transaction/transaction';
import type { Transaction as TransactionRow } from './generated/client';
import { PrismaService } from './prisma.service';

function toMoney(cents: number, field: string, id: string): Money {
  const money = Money.fromCents(cents);
  if (!money.ok) {
    // Corrupt stored data is an infrastructure fault, not a business outcome.
    throw new Error(
      `Transaction ${id} has an invalid amount in ${field}: ${cents}`,
    );
  }
  return money.value;
}

function toDomain(row: TransactionRow): Transaction {
  return {
    id: row.id,
    reference: row.reference,
    productId: row.productId,
    customerId: row.customerId,
    quantity: row.quantity,
    amounts: {
      product: toMoney(row.productAmountCents, 'product_amount_cents', row.id),
      baseFee: toMoney(row.baseFeeCents, 'base_fee_cents', row.id),
      deliveryFee: toMoney(row.deliveryFeeCents, 'delivery_fee_cents', row.id),
      total: toMoney(row.totalCents, 'total_cents', row.id),
    },
    currency: row.currency,
    status: row.status,
    providerTransactionId: row.providerTransactionId,
    failureReason: row.failureReason,
    delivery: {
      address: row.deliveryAddress,
      city: row.deliveryCity,
      region: row.deliveryRegion,
      notes: row.deliveryNotes,
    },
    createdAt: row.createdAt,
  };
}

/** Thrown inside a DB transaction to roll it back when the conditional stock update matches no row. */
class StockUnavailableError extends Error {}

@Injectable()
export class PrismaTransactionRepository implements TransactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createPending(input: NewTransaction): Promise<Transaction> {
    const row = await this.prisma.transaction.create({
      data: {
        reference: input.reference,
        productId: input.productId,
        customerId: input.customerId,
        quantity: input.quantity,
        productAmountCents: input.amounts.product.cents,
        baseFeeCents: input.amounts.baseFee.cents,
        deliveryFeeCents: input.amounts.deliveryFee.cents,
        totalCents: input.amounts.total.cents,
        currency: input.currency,
        status: 'PENDING',
        deliveryAddress: input.delivery.address,
        deliveryCity: input.delivery.city,
        deliveryRegion: input.delivery.region,
        deliveryNotes: input.delivery.notes,
      },
    });
    return toDomain(row);
  }

  async findById(id: string): Promise<Transaction | null> {
    const row = await this.prisma.transaction.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByReference(reference: string): Promise<Transaction | null> {
    const row = await this.prisma.transaction.findUnique({
      where: { reference },
    });
    return row ? toDomain(row) : null;
  }

  async claimForPayment(id: string, staleAfterMs: number): Promise<boolean> {
    const now = Date.now();
    const { count } = await this.prisma.transaction.updateMany({
      where: {
        id,
        status: 'PENDING',
        providerTransactionId: null,
        OR: [
          { paymentStartedAt: null },
          { paymentStartedAt: { lt: new Date(now - staleAfterMs) } },
        ],
      },
      data: { paymentStartedAt: new Date(now) },
    });
    return count === 1;
  }

  async releasePaymentClaim(id: string): Promise<void> {
    await this.prisma.transaction.updateMany({
      where: { id, providerTransactionId: null },
      data: { paymentStartedAt: null },
    });
  }

  async attachProviderTransaction(
    id: string,
    providerTransactionId: string,
  ): Promise<void> {
    await this.prisma.transaction.update({
      where: { id },
      data: { providerTransactionId },
    });
  }

  async settleApproved(
    id: string,
    providerStatus: string,
  ): Promise<ApprovedSettlement> {
    try {
      return await this.prisma.$transaction(async (db) => {
        const { count } = await db.transaction.updateMany({
          where: { id, status: 'PENDING' },
          data: { status: 'APPROVED', providerStatus },
        });
        const row = await db.transaction.findUniqueOrThrow({ where: { id } });

        if (count === 0) {
          const existing = await db.delivery.findUnique({
            where: { transactionId: id },
          });
          return {
            kind: 'ALREADY_FINAL',
            transaction: toDomain(row),
            deliveryId: existing?.id ?? null,
          } as const;
        }

        // Atomic guard: never lets stock go negative, even with concurrent approvals.
        const stock = await db.product.updateMany({
          where: { id: row.productId, stock: { gte: row.quantity } },
          data: { stock: { decrement: row.quantity } },
        });
        if (stock.count === 0) throw new StockUnavailableError();

        const delivery = await db.delivery.create({
          data: {
            transactionId: id,
            customerId: row.customerId,
            productId: row.productId,
            quantity: row.quantity,
            address: row.deliveryAddress,
            city: row.deliveryCity,
            region: row.deliveryRegion,
            notes: row.deliveryNotes,
          },
        });
        return {
          kind: 'SETTLED',
          transaction: toDomain(row),
          deliveryId: delivery.id,
        } as const;
      });
    } catch (error) {
      if (error instanceof StockUnavailableError) {
        return { kind: 'STOCK_UNAVAILABLE' };
      }
      throw error;
    }
  }

  async settleUnsuccessful(
    id: string,
    outcome: UnsuccessfulOutcome,
  ): Promise<SettledOutcome> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: outcome.status,
        providerStatus: outcome.providerStatus,
        failureReason: outcome.failureReason,
      },
    });
    const row = await this.prisma.transaction.findUniqueOrThrow({
      where: { id },
    });
    return {
      transaction: toDomain(row),
      deliveryId: count === 1 ? null : await this.findDeliveryId(id),
    };
  }

  async findDeliveryId(transactionId: string): Promise<string | null> {
    const delivery = await this.prisma.delivery.findUnique({
      where: { transactionId },
    });
    return delivery?.id ?? null;
  }
}
