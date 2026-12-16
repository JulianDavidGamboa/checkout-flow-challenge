import { randomUUID } from 'crypto';

// Accepts what tracing tools send (UUIDs, hex, dotted/dashed ids) and nothing that could forge
// a log line: no whitespace, no control characters, bounded length.
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** Reuses the caller's X-Request-Id when it is safe to log, otherwise mints a new one. */
export function resolveRequestId(
  header: string | string[] | undefined,
): string {
  const candidate = Array.isArray(header) ? header[0] : header;
  return candidate !== undefined && SAFE_REQUEST_ID.test(candidate)
    ? candidate
    : randomUUID();
}
