import { ApiError } from './http';

/** What a screen needs to explain a failure: a readable message and the server's code, if any. */
export interface Failure {
  message: string;
  code: string | null;
}

export function toFailure(error: unknown, generic: Failure): Failure {
  return error instanceof ApiError ? { message: error.message, code: error.code } : generic;
}
