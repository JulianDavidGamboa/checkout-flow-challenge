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
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { ERROR_RESPONSE_SCHEMA, WEBHOOK_BODY_SCHEMA } from '../swagger-schemas';

/**
 * Receives provider events. The body is deliberately not validated against a DTO: its shape is
 * defined by the provider and trusted only after its signature is verified in the use case.
 */
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly handleEvent: HandlePaymentEventUseCase) {}

  @Post('payment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive a payment provider event',
    description:
      'Reconciles transactions left PENDING. A verified event is always acknowledged with 200, even when ignored, because the provider retries anything else.',
  })
  @ApiBody({ schema: WEBHOOK_BODY_SCHEMA })
  @ApiResponse({
    status: 200,
    schema: { type: 'object', properties: { received: { type: 'boolean' } } },
  })
  @ApiResponse({
    status: 401,
    description: 'EVENT_SIGNATURE_INVALID',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 422,
    description: 'EVENT_MALFORMED',
    schema: ERROR_RESPONSE_SCHEMA,
  })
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
