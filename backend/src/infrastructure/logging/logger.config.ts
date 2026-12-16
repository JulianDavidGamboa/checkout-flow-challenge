import type { IncomingMessage, ServerResponse } from 'http';
import type { Params } from 'nestjs-pino';
import { resolveRequestId } from './request-id';

export const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const REQUEST_ID_HEADER = 'x-request-id';

const PROBE_PATH = /\/health(\/ready)?$/;

function pathOf(url: string | undefined): string {
  return (url ?? '').split('?')[0];
}

export interface HttpLogOptions {
  level: LogLevel;
  genReqId: (req: IncomingMessage, res: ServerResponse) => string;
  redact: string[];
  serializers: {
    req: (req: { id: string; method: string; url?: string }) => {
      id: string;
      method: string;
      url: string;
    };
    res: (res: { statusCode: number }) => { statusCode: number };
  };
  customLogLevel: (
    req: IncomingMessage,
    res: ServerResponse,
    error?: Error,
  ) => 'error' | 'warn' | 'info';
  customSuccessMessage: (req: IncomingMessage, res: ServerResponse) => string;
  customErrorMessage: (req: IncomingMessage, res: ServerResponse) => string;
  autoLogging: { ignore: (req: IncomingMessage) => boolean };
}

/**
 * One JSON line per request, carrying the request id. Only the method, the path (never the
 * query string) and the status are logged: bodies and headers can hold card tokens or customer
 * data, so they are never serialized.
 */
export function buildLoggerOptions(level: LogLevel): Params & {
  pinoHttp: HttpLogOptions;
} {
  return {
    pinoHttp: {
      level,
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const id = resolveRequestId(req.headers[REQUEST_ID_HEADER]);
        res.setHeader(REQUEST_ID_HEADER, id);
        return id;
      },
      redact: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      serializers: {
        req: (req: { id: string; method: string; url?: string }) => ({
          id: req.id,
          method: req.method,
          url: pathOf(req.url),
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      customLogLevel: (
        _req: IncomingMessage,
        res: ServerResponse,
        error?: Error,
      ) => {
        if (error || res.statusCode >= 500) return 'error';
        return res.statusCode >= 400 ? 'warn' : 'info';
      },
      customSuccessMessage: (req: IncomingMessage, res: ServerResponse) =>
        `${req.method} ${pathOf(req.url)} ${res.statusCode}`,
      customErrorMessage: (req: IncomingMessage, res: ServerResponse) =>
        `${req.method} ${pathOf(req.url)} ${res.statusCode} failed`,
      autoLogging: {
        // Load balancers poll these every few seconds; logging them only adds noise.
        ignore: (req: IncomingMessage) => PROBE_PATH.test(pathOf(req.url)),
      },
    },
  };
}
