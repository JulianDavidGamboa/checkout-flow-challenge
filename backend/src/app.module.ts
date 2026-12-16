import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { buildLoggerOptions } from './infrastructure/logging/logger.config';
import type { LogLevel } from './infrastructure/logging/logger.config';
import { PrismaReadinessProbe } from './infrastructure/prisma/prisma-readiness.probe';
import { PrismaService } from './infrastructure/prisma/prisma.service';
import { READINESS_PROBE } from './application/ports/readiness-probe';
import { validateEnv } from './infrastructure/config/env.validation';
import { HealthController } from './presentation/http/health.controller';
import { PaymentsModule } from './presentation/http/payments/payments.module';
import { ProductsModule } from './presentation/http/products/products.module';
import { TransactionsModule } from './presentation/http/transactions/transactions.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildLoggerOptions(config.getOrThrow<LogLevel>('LOG_LEVEL')),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ProductsModule,
    PaymentsModule,
    TransactionsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    PrismaService,
    { provide: READINESS_PROBE, useClass: PrismaReadinessProbe },
  ],
})
export class AppModule {}
