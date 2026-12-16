import { readFileSync } from 'fs';
import type { PoolConfig } from 'pg';

export const SSL_MODES = ['disable', 'verify', 'no-verify'] as const;
export type SslMode = (typeof SSL_MODES)[number];

export interface DatabaseSettings {
  url: string;
  ssl: SslMode;
  /** PEM bundle on disk (e.g. the RDS global bundle). Only valid with `verify`. */
  sslCaPath: string | undefined;
  poolMax: number;
}

type RawEnv = Record<string, unknown>;

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

/** Single parsing point for DB env vars; shared by the Nest app and the standalone seed script. */
export function databaseSettingsFromEnv(env: RawEnv): DatabaseSettings {
  const url = asString(env.DATABASE_URL);
  if (!url)
    throw new Error('Invalid database configuration: DATABASE_URL is required');

  const ssl = (asString(env.DATABASE_SSL) ?? 'disable') as SslMode;
  if (!SSL_MODES.includes(ssl)) {
    throw new Error(
      `Invalid database configuration: DATABASE_SSL must be one of ${SSL_MODES.join(', ')}`,
    );
  }

  const poolMax = Number(
    asString(env.DATABASE_POOL_MAX) ?? env.DATABASE_POOL_MAX ?? 10,
  );
  if (!Number.isInteger(poolMax) || poolMax < 1) {
    throw new Error(
      'Invalid database configuration: DATABASE_POOL_MAX must be a positive integer',
    );
  }

  const sslCaPath = asString(env.DATABASE_SSL_CA_PATH);
  if (sslCaPath && ssl !== 'verify') {
    throw new Error(
      'Invalid database configuration: DATABASE_SSL_CA_PATH requires DATABASE_SSL=verify',
    );
  }

  return { url, ssl, sslCaPath, poolMax };
}

const URL_SSL_PARAMS = [
  'sslmode',
  'ssl',
  'sslrootcert',
  'sslcert',
  'sslkey',
  'uselibpqcompat',
];

/**
 * `pg` lets URL parameters override the `ssl` option, and treats sslmode=require as verify-full.
 * Removing them keeps DATABASE_SSL the only switch, so behavior is the same in every environment.
 */
function stripSslParams(rawUrl: string): string {
  const url = new URL(rawUrl);
  for (const param of URL_SSL_PARAMS) url.searchParams.delete(param);
  return url.toString();
}

export function toPgPoolConfig(
  settings: DatabaseSettings,
  readFile: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): PoolConfig {
  const connectionString = stripSslParams(settings.url);

  if (settings.ssl === 'disable') {
    return { connectionString, ssl: false, max: settings.poolMax };
  }
  if (settings.ssl === 'no-verify') {
    return {
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: settings.poolMax,
    };
  }
  return {
    connectionString,
    ssl: settings.sslCaPath
      ? { rejectUnauthorized: true, ca: readFile(settings.sslCaPath) }
      : { rejectUnauthorized: true },
    max: settings.poolMax,
  };
}
