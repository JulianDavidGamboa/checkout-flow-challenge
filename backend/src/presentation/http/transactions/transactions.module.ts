import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CUSTOMER_REPOSITORY } from '../../../application/ports/customer.repository';
import type { CustomerRepository } from '../../../application/ports/customer.repository';
import { PAYMENT_EVENT_VERIFIER } from '../../../application/ports/payment-event-verifier';
import type { PaymentEventVerifier } from '../../../application/ports/payment-event-verifier';
import { PAYMENT_GATEWAY } from '../../../application/ports/payment-gateway';
import type { PaymentGateway } from '../../../application/ports/payment-gateway';
import { PRODUCT_REPOSITORY } from '../../../application/ports/product.repository';
import type { ProductRepository } from '../../../application/ports/product.repository';
import { REFERENCE_GENERATOR } from '../../../application/ports/reference-generator';
import type { ReferenceGenerator } from '../../../application/ports/reference-generator';
import { TRANSACTION_REPOSITORY } from '../../../application/ports/transaction.repository';
import type { TransactionRepository } from '../../../application/ports/transaction.repository';
import { PRICING_CONFIG } from '../../../application/shared/pricing-config';
import type { PricingConfig } from '../../../application/shared/pricing-config';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { HandlePaymentEventUseCase } from '../../../application/use-cases/handle-payment-event.use-case';
import {
  PAYMENT_SETTINGS,
  PayTransactionUseCase,
} from '../../../application/use-cases/pay-transaction.use-case';
import type { PaymentSettings } from '../../../application/use-cases/pay-transaction.use-case';
import { UpsertCustomerUseCase } from '../../../application/use-cases/upsert-customer.use-case';
import { buildPricingConfig } from '../../../infrastructure/config/pricing.config';
import { ChecksumEventVerifier } from '../../../infrastructure/payment/event-signature';
import { PrismaCustomerRepository } from '../../../infrastructure/prisma/prisma-customer.repository';
import { PrismaProductRepository } from '../../../infrastructure/prisma/prisma-product.repository';
import { PrismaTransactionRepository } from '../../../infrastructure/prisma/prisma-transaction.repository';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { CryptoReferenceGenerator } from '../../../infrastructure/reference/crypto-reference.generator';
import { CustomersController } from '../customers/customers.controller';
import { WebhooksController } from '../webhooks/webhooks.controller';
import { PaymentsModule } from '../payments/payments.module';
import { TransactionsController } from './transactions.controller';

@Module({
  imports: [PaymentsModule],
  controllers: [
    TransactionsController,
    CustomersController,
    WebhooksController,
  ],
  providers: [
    PrismaService,
    { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    { provide: CUSTOMER_REPOSITORY, useClass: PrismaCustomerRepository },
    { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository },
    { provide: REFERENCE_GENERATOR, useClass: CryptoReferenceGenerator },
    {
      provide: PRICING_CONFIG,
      useFactory: (config: ConfigService) =>
        buildPricingConfig({
          BASE_FEE_CENTS: config.getOrThrow<number>('BASE_FEE_CENTS'),
          DELIVERY_FEE_CENTS: config.getOrThrow<number>('DELIVERY_FEE_CENTS'),
          MAX_ORDER_QUANTITY: config.getOrThrow<number>('MAX_ORDER_QUANTITY'),
        }),
      inject: [ConfigService],
    },
    {
      provide: CreateTransactionUseCase,
      useFactory: (
        products: ProductRepository,
        customers: CustomerRepository,
        transactions: TransactionRepository,
        references: ReferenceGenerator,
        pricing: PricingConfig,
      ) =>
        new CreateTransactionUseCase(
          products,
          customers,
          transactions,
          references,
          pricing,
        ),
      inject: [
        PRODUCT_REPOSITORY,
        CUSTOMER_REPOSITORY,
        TRANSACTION_REPOSITORY,
        REFERENCE_GENERATOR,
        PRICING_CONFIG,
      ],
    },
    {
      provide: PAYMENT_SETTINGS,
      useFactory: (config: ConfigService): PaymentSettings => ({
        poll: {
          attempts: config.getOrThrow<number>('PAYMENT_POLL_ATTEMPTS'),
          intervalMs: config.getOrThrow<number>('PAYMENT_POLL_INTERVAL_MS'),
        },
        claimTtlMs: config.getOrThrow<number>('PAYMENT_CLAIM_TTL_MS'),
      }),
      inject: [ConfigService],
    },
    {
      provide: PayTransactionUseCase,
      useFactory: (
        transactions: TransactionRepository,
        customers: CustomerRepository,
        products: ProductRepository,
        gateway: PaymentGateway,
        settings: PaymentSettings,
      ) =>
        new PayTransactionUseCase(
          transactions,
          customers,
          products,
          gateway,
          settings,
        ),
      inject: [
        TRANSACTION_REPOSITORY,
        CUSTOMER_REPOSITORY,
        PRODUCT_REPOSITORY,
        PAYMENT_GATEWAY,
        PAYMENT_SETTINGS,
      ],
    },
    {
      provide: PAYMENT_EVENT_VERIFIER,
      useFactory: (config: ConfigService) =>
        new ChecksumEventVerifier(
          config.getOrThrow<string>('PAYMENT_EVENTS_SECRET'),
        ),
      inject: [ConfigService],
    },
    {
      provide: HandlePaymentEventUseCase,
      useFactory: (
        verifier: PaymentEventVerifier,
        transactions: TransactionRepository,
      ) => new HandlePaymentEventUseCase(verifier, transactions),
      inject: [PAYMENT_EVENT_VERIFIER, TRANSACTION_REPOSITORY],
    },
    {
      provide: GetTransactionUseCase,
      useFactory: (transactions: TransactionRepository) =>
        new GetTransactionUseCase(transactions),
      inject: [TRANSACTION_REPOSITORY],
    },
    {
      provide: UpsertCustomerUseCase,
      useFactory: (customers: CustomerRepository) =>
        new UpsertCustomerUseCase(customers),
      inject: [CUSTOMER_REPOSITORY],
    },
  ],
})
export class TransactionsModule {}
