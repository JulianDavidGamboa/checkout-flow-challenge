export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, message: string, code: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const isAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError';

async function errorFrom(response: Response): Promise<ApiError> {
  const fallback = `The server answered with an error (${response.status})`;
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null) {
      const { message, code } = body as { message?: unknown; code?: unknown };
      return new ApiError(
        response.status,
        typeof message === 'string' && message ? message : fallback,
        typeof code === 'string' ? code : null,
      );
    }
  } catch {
    // The body was not JSON: the generic message below is all we can say.
  }
  return new ApiError(response.status, fallback);
}

/** One request, one failure policy: everything except an abort becomes an ApiError with a readable message. */
async function requestJson(
  url: string,
  fetchFn: typeof fetch,
  init: RequestInit,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchFn(url, init);
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  if (!response.ok) throw await errorFrom(response);
  try {
    return await response.json();
  } catch {
    throw new ApiError(response.status, 'The server sent an unexpected response');
  }
}

export function getJson(
  url: string,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
): Promise<unknown> {
  return requestJson(url, fetchFn, { headers: { Accept: 'application/json' }, signal });
}

export function postJson(
  url: string,
  body: unknown,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
  headers: Record<string, string> = {},
): Promise<unknown> {
  return requestJson(url, fetchFn, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
}
