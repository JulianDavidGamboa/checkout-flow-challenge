import { ApiError, postJson } from '../../../shared/api/http';
import type { CardDetails } from '../../checkout/card/cardVault';

export interface CardTokenApi {
  /** Exchanges the card for a single-use token. Resolves to the token id only. */
  tokenize(card: CardDetails): Promise<string>;
}

interface Config {
  baseUrl: string;
  publicKey: string;
}

/**
 * The browser talks to the payment provider directly, so the card number never reaches our
 * server. Errors are rewritten to fixed messages: the provider's text can echo the number.
 */
export function createCardTokenApi(
  { baseUrl, publicKey }: Config,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): CardTokenApi {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async tokenize(card) {
      let body: unknown;
      try {
        body = await postJson(
          `${root}/tokens/cards`,
          {
            number: card.number,
            cvc: card.cvc,
            exp_month: card.expMonth,
            exp_year: card.expYear,
            card_holder: card.holder,
          },
          fetchFn,
          undefined,
          { Authorization: `Bearer ${publicKey}` },
        );
      } catch (error) {
        throw sanitize(error);
      }
      const id = (body as { data?: { id?: unknown } } | null)?.data?.id;
      if (typeof id !== 'string' || id === '') {
        throw new ApiError(201, 'The payment provider sent an unexpected response');
      }
      return id;
    },
  };
}

function sanitize(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error;
  if (error.status === 422) {
    return new ApiError(
      422,
      'We could not verify this card. Check the details and try again.',
      'CARD_REJECTED',
    );
  }
  if (error.status === 401 || error.status === 403) {
    return new ApiError(
      error.status,
      'Card payments are not available right now. Please try again later.',
      'CARD_PAYMENTS_UNAVAILABLE',
    );
  }
  return error;
}
