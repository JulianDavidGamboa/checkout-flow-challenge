import { Injectable } from '@nestjs/common';
import type { TransactionRepository } from '../../application/ports/transaction.repository';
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
}
