import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  validateSync,
} from 'class-validator';
import { LOG_LEVELS } from '../logging/logger.config';
import type { LogLevel } from '../logging/logger.config';
import { SSL_MODES } from './database.config';
import type { SslMode } from './database.config';

const ENVIRONMENTS = ['development', 'test', 'production'] as const;

export class EnvironmentVariables {
  @IsIn(ENVIRONMENTS)
  NODE_ENV: (typeof ENVIRONMENTS)[number] = 'development';

  /** Minimum level written to the JSON logs. */
  @IsIn(LOG_LEVELS)
  LOG_LEVEL: LogLevel = 'info';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsIn(SSL_MODES)
  DATABASE_SSL: SslMode = 'disable';

  @IsOptional()
  @IsString()
  DATABASE_SSL_CA_PATH?: string;

  @IsInt()
  @Min(1)
  DATABASE_POOL_MAX: number = 10;

  @IsUrl({ require_tld: false })
  PAYMENT_API_URL: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PUBLIC_KEY: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PRIVATE_KEY: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_INTEGRITY_SECRET: string;

  /** Secret that signs provider events. Distinct from the keys and the integrity secret. */
  @IsString()
  @IsNotEmpty()
  PAYMENT_EVENTS_SECRET: string;

  /** How many reverse proxies (load balancers) sit in front of the API. 0 when exposed directly. */
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY_HOPS: number = 0;

  @IsInt()
  @Min(100)
  PAYMENT_TIMEOUT_MS: number = 10000;

  /** How many times the final status is read after a charge before answering PENDING. */
  @IsInt()
  @Min(1)
  PAYMENT_POLL_ATTEMPTS: number = 8;

  @IsInt()
  @Min(0)
  PAYMENT_POLL_INTERVAL_MS: number = 1000;

  /** A payment claim older than this is treated as abandoned. Keep it above PAYMENT_TIMEOUT_MS. */
  @IsInt()
  @Min(1000)
  PAYMENT_CLAIM_TTL_MS: number = 60000;

  @IsInt()
  @Min(0)
  BASE_FEE_CENTS: number = 300000;

  @IsInt()
  @Min(0)
  DELIVERY_FEE_CENTS: number = 800000;

  @IsInt()
  @Min(1)
  MAX_ORDER_QUANTITY: number = 10;

  /** Comma separated list of allowed browser origins. */
  @IsString()
  @IsNotEmpty()
  CORS_ORIGINS: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const instance = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(instance, { skipMissingProperties: false });

  if (errors.length > 0) {
    const fields = errors.map((error) => error.property).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  return instance;
}

export function parseOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
