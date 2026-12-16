import { Injectable } from '@nestjs/common';
import { err, ok } from '../../domain/shared/result';
import type { AsyncResult, Result } from '../../domain/shared/result';
import { PROVIDER_STATUSES } from '../../application/ports/payment-gateway';
import type {
  AcceptanceDocument,
  AcceptanceTokens,
  ChargeRequest,
  GatewayError,
  PaymentGateway,
  ProviderStatus,
  ProviderTransaction,
} from '../../application/ports/payment-gateway';
import { defaultSleep } from '../../application/services/await-final-status';
import type { Sleep } from '../../application/services/await-final-status';
import { signIntegrity } from './integrity-signature';

export interface PaymentGatewayConfig {
  baseUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  timeoutMs: number;
  /** Extra attempts for idempotent reads only. */
  getRetries: number;
}

const RETRY_BACKOFF_MS = 250;

type Json = Record<string, unknown>;

const unavailable = (message: string): GatewayError => ({
  kind: 'UNAVAILABLE',
  message,
  messages: [],
});

/** Provider validation errors nest messages as { field: [text] | { messages: {...} } }. */
function flattenMessages(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(flattenMessages);
  if (value && typeof value === 'object')
    return Object.values(value).flatMap(flattenMessages);
  return [];
}

function toGatewayError(status: number, body: Json): GatewayError {
  const error = (body.error ?? {}) as Json;
  if (status === 401 || status === 403) {
    // The provider echoes the offending key in `reason`; never forward it.
    return {
      kind: 'AUTH',
      message: 'The payment provider rejected our credentials',
      messages: [],
    };
  }
  if (status === 404) {
    return {
      kind: 'NOT_FOUND',
      message: 'The payment provider transaction was not found',
      messages: [],
    };
  }
  if (status >= 400 && status < 500) {
    return {
      kind: 'VALIDATION',
      message: 'The payment provider rejected the request',
      messages: flattenMessages(error.messages),
    };
  }
  return unavailable(`The payment provider failed with status ${status}`);
}

const asDocument = (value: unknown): AcceptanceDocument | null => {
  const doc = value as
    { acceptance_token?: unknown; permalink?: unknown } | undefined;
  return typeof doc?.acceptance_token === 'string' &&
    typeof doc.permalink === 'string'
    ? { token: doc.acceptance_token, permalink: doc.permalink }
    : null;
};

const asStatus = (value: unknown): ProviderStatus =>
  PROVIDER_STATUSES.includes(value as ProviderStatus)
    ? (value as ProviderStatus)
    : 'ERROR';

function toProviderTransaction(
  body: Json,
): Result<ProviderTransaction, GatewayError> {
  const data = body.data as
    { id?: unknown; status?: unknown; status_message?: unknown } | undefined;
  if (typeof data?.id !== 'string')
    return err(unavailable('Unexpected provider response'));
  return ok({
    id: data.id,
    // VOIDED and any status we do not know are treated as ERROR: never as a successful payment.
    status: asStatus(data.status),
    statusMessage:
      typeof data.status_message === 'string' ? data.status_message : null,
  });
}

@Injectable()
export class HttpPaymentGateway implements PaymentGateway {
  constructor(
    private readonly config: PaymentGatewayConfig,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  async getAcceptanceTokens(): AsyncResult<AcceptanceTokens, GatewayError> {
    const response = await this.request(
      'GET',
      '/merchants/info',
      undefined,
      {
        'x-merchant-public-key': this.config.publicKey,
      },
      this.config.getRetries,
    );
    if (!response.ok) return response;

    const data = (response.value.data ?? {}) as Json;
    const acceptanceToken = asDocument(data.presigned_acceptance);
    const personalDataAuth = asDocument(data.presigned_personal_data_auth);
    return acceptanceToken && personalDataAuth
      ? ok({ acceptanceToken, personalDataAuth })
      : err(unavailable('Unexpected provider response'));
  }

  async charge(
    request: ChargeRequest,
  ): AsyncResult<ProviderTransaction, GatewayError> {
    const body = {
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataAuthToken,
      amount_in_cents: request.amount.cents,
      currency: request.currency,
      customer_email: request.customerEmail,
      reference: request.reference,
      signature: signIntegrity({
        reference: request.reference,
        amountInCents: request.amount.cents,
        currency: request.currency,
        secret: this.config.integritySecret,
      }),
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
    };
    // retries = 0: charging is not idempotent from our side.
    const response = await this.request(
      'POST',
      '/transactions',
      body,
      this.privateAuth(),
      0,
    );
    return response.ok ? toProviderTransaction(response.value) : response;
  }

  async getTransaction(
    providerTransactionId: string,
  ): AsyncResult<ProviderTransaction, GatewayError> {
    const path = `/transactions/${encodeURIComponent(providerTransactionId)}`;
    const response = await this.request(
      'GET',
      path,
      undefined,
      this.privateAuth(),
      this.config.getRetries,
    );
    return response.ok ? toProviderTransaction(response.value) : response;
  }

  private privateAuth(): Record<string, string> {
    return { Authorization: `Bearer ${this.config.privateKey}` };
  }

  private async request(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    headers: Record<string, string>,
    retries: number,
  ): AsyncResult<Json, GatewayError> {
    let result = await this.attempt(method, path, body, headers);
    for (
      let retry = 1;
      retry <= retries && !result.ok && result.error.kind === 'UNAVAILABLE';
      retry += 1
    ) {
      await this.sleep(RETRY_BACKOFF_MS * retry);
      result = await this.attempt(method, path, body, headers);
    }
    return result;
  }

  private async attempt(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    headers: Record<string, string>,
  ): AsyncResult<Json, GatewayError> {
    try {
      const response = await this.fetchFn(`${this.config.baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      const parsed = await this.parse(response);
      if (!parsed.ok) return parsed;
      return response.ok
        ? ok(parsed.value)
        : err(toGatewayError(response.status, parsed.value));
    } catch {
      // Network failure or timeout. The cause may embed request details, so it is not propagated.
      return err(unavailable('Could not reach the payment provider'));
    }
  }

  private async parse(response: Response): Promise<Result<Json, GatewayError>> {
    try {
      return ok((await response.json()) as Json);
    } catch {
      // An error status with an empty body is still an error; only a 2xx must be valid JSON.
      return response.ok
        ? err(unavailable('Unexpected provider response'))
        : ok({});
    }
  }
}
