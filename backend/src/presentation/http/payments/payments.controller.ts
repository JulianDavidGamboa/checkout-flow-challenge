import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GetAcceptanceTokensUseCase } from '../../../application/use-cases/get-acceptance-tokens.use-case';
import type { AcceptanceTokens } from '../../../application/ports/payment-gateway';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { RATE_LIMITS } from '../rate-limits';
import {
  ACCEPTANCE_RESPONSE_SCHEMA,
  ERROR_RESPONSE_SCHEMA,
} from '../swagger-schemas';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly getAcceptanceTokens: GetAcceptanceTokensUseCase,
  ) {}

  /** Tokens are single use: the client must call this for every payment attempt. */
  @Get('acceptance')
  @ApiOperation({
    summary: 'Fresh single-use acceptance tokens and the documents to accept',
    description:
      'Call once per payment attempt: the provider rejects a token that was already used.',
  })
  @ApiResponse({ status: 200, schema: ACCEPTANCE_RESPONSE_SCHEMA })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @ApiResponse({
    status: 502,
    description: 'PAYMENT_PROVIDER_UNAVAILABLE',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @Throttle(RATE_LIMITS.acceptance)
  async acceptance(): Promise<AcceptanceTokens> {
    return match(await this.getAcceptanceTokens.execute(), {
      ok: (tokens) => tokens,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
