import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
} from '@nestjs/common';
import { HandlePaymentEventUseCase } from '../../../application/use-cases/handle-payment-event.use-case';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';

/**
 * Receives provider events. The body is deliberately not validated against a DTO: its shape is
 * defined by the provider and trusted only after its signature is verified in the use case.
 */
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly handleEvent: HandlePaymentEventUseCase) {}

  @Post('payment')
  @HttpCode(HttpStatus.OK)
  async payment(
    @Body() body: unknown,
    @Headers('x-event-checksum') checksum: string | undefined,
  ): Promise<{ received: true }> {
    const result = await this.handleEvent.execute({
      body,
      checksumHeader: checksum,
    });
    return match(result, {
      ok: (outcome) => {
        if (outcome.result === 'IGNORED' && outcome.reason !== 'NOT_FINAL') {
          // No payload data here: only the reason, never customer or card information.
          this.logger.warn(`Payment event ignored: ${outcome.reason}`);
        }
        return { received: true } as const;
      },
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
