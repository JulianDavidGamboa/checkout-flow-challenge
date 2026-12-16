import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PAYMENT_GATEWAY } from '../../../application/ports/payment-gateway';
import type { PaymentGateway } from '../../../application/ports/payment-gateway';
import { GetAcceptanceTokensUseCase } from '../../../application/use-cases/get-acceptance-tokens.use-case';
import { HttpPaymentGateway } from '../../../infrastructure/payment/http-payment.gateway';
import { PaymentsController } from './payments.controller';

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      useFactory: (config: ConfigService) =>
        new HttpPaymentGateway({
          baseUrl: config.getOrThrow<string>('PAYMENT_API_URL'),
          publicKey: config.getOrThrow<string>('PAYMENT_PUBLIC_KEY'),
          privateKey: config.getOrThrow<string>('PAYMENT_PRIVATE_KEY'),
          integritySecret: config.getOrThrow<string>(
            'PAYMENT_INTEGRITY_SECRET',
          ),
          timeoutMs: config.getOrThrow<number>('PAYMENT_TIMEOUT_MS'),
          getRetries: 2,
        }),
      inject: [ConfigService],
    },
    {
      provide: GetAcceptanceTokensUseCase,
      useFactory: (gateway: PaymentGateway) =>
        new GetAcceptanceTokensUseCase(gateway),
      inject: [PAYMENT_GATEWAY],
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentsModule {}
