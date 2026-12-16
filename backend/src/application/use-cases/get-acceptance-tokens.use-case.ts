import { mapErr } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type {
  AcceptanceTokens,
  PaymentGateway,
} from '../ports/payment-gateway';
import { fromGatewayError } from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';

export class GetAcceptanceTokensUseCase {
  constructor(private readonly gateway: PaymentGateway) {}

  async execute(): AsyncResult<AcceptanceTokens, ApplicationError> {
    return mapErr(await this.gateway.getAcceptanceTokens(), fromGatewayError);
  }
}
