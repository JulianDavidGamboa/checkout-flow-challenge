import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './infrastructure/config/env.validation';
import { HealthController } from './presentation/http/health.controller';
import { PaymentsModule } from './presentation/http/payments/payments.module';
import { ProductsModule } from './presentation/http/products/products.module';
import { TransactionsModule } from './presentation/http/transactions/transactions.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ProductsModule,
    PaymentsModule,
    TransactionsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
