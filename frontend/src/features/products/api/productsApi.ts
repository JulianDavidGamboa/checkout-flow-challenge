import { ApiError, getJson } from '../../../shared/api/http';
import type { Product } from '../types';

export interface ProductsApi {
  list(signal?: AbortSignal): Promise<Product[]>;
}

const isInteger = (value: unknown): value is number => Number.isInteger(value);

function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.description === 'string' &&
    typeof p.imageUrl === 'string' &&
    typeof p.currency === 'string' &&
    isInteger(p.priceCents) &&
    isInteger(p.stock)
  );
}

const unexpected = () => new ApiError(200, 'The server sent an unexpected response');

export function createProductsApi(
  baseUrl: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): ProductsApi {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async list(signal) {
      const body = await getJson(`${root}/products`, fetchFn, signal);
      if (!Array.isArray(body) || !body.every(isProduct)) throw unexpected();
      return body;
    },
  };
}
