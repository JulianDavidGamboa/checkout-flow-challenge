import { Controller, Get } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { GetAcceptanceTokensUseCase } from '../../../application/use-cases/get-acceptance-tokens.use-case';
import type { AcceptanceTokens } from '../../../application/ports/payment-gateway';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { RATE_LIMITS } from '../rate-limits';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly getAcceptanceTokens: GetAcceptanceTokensUseCase,
  ) {}

  /** Tokens are single use: the client must call this for every payment attempt. */
  @Get('acceptance')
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
