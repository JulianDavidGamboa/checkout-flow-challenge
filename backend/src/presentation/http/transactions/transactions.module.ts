import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CUSTOMER_REPOSITORY } from '../../../application/ports/customer.repository';
import type { CustomerRepository } from '../../../application/ports/customer.repository';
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
import { UpsertCustomerUseCase } from '../../../application/use-cases/upsert-customer.use-case';
import { buildPricingConfig } from '../../../infrastructure/config/pricing.config';
import { PrismaCustomerRepository } from '../../../infrastructure/prisma/prisma-customer.repository';
import { PrismaProductRepository } from '../../../infrastructure/prisma/prisma-product.repository';
import { PrismaTransactionRepository } from '../../../infrastructure/prisma/prisma-transaction.repository';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { CryptoReferenceGenerator } from '../../../infrastructure/reference/crypto-reference.generator';
import { CustomersController } from '../customers/customers.controller';
import { TransactionsController } from './transactions.controller';

@Module({
  controllers: [TransactionsController, CustomersController],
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
