import { ApiError, getJson } from '../../../shared/api/http';
import type { AcceptanceDocument, AcceptanceTokens } from '../types';

export interface AcceptanceApi {
  get(signal?: AbortSignal): Promise<AcceptanceTokens>;
}

function isDocument(value: unknown): value is AcceptanceDocument {
  if (typeof value !== 'object' || value === null) return false;
  const doc = value as Record<string, unknown>;
  return (
    typeof doc.token === 'string' &&
    doc.token !== '' &&
    typeof doc.permalink === 'string' &&
    doc.permalink !== ''
  );
}

export function createAcceptanceApi(
  baseUrl: string,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): AcceptanceApi {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async get(signal) {
      const body = await getJson(`${root}/payments/acceptance`, fetchFn, signal);
      const tokens = body as Partial<AcceptanceTokens> | null;
      if (
        typeof body !== 'object' ||
        tokens === null ||
        !isDocument(tokens.acceptanceToken) ||
        !isDocument(tokens.personalDataAuth)
      ) {
        throw new ApiError(200, 'The server sent an unexpected response');
      }
      return { acceptanceToken: tokens.acceptanceToken, personalDataAuth: tokens.personalDataAuth };
    },
  };
}
