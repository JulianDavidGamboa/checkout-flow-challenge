import { parseOrigins, validateEnv } from './env.validation';

const paymentEnv = {
  PAYMENT_API_URL: 'https://provider.test/v1',
  PAYMENT_PUBLIC_KEY: 'pub_key',
  PAYMENT_PRIVATE_KEY: 'prv_key',
  PAYMENT_INTEGRITY_SECRET: 'secret',
  PAYMENT_EVENTS_SECRET: 'events_secret',
};

const validEnv = {
  ...paymentEnv,
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  CORS_ORIGINS: 'http://localhost:5173,https://app.example.com',
};

describe('validateEnv', () => {
  it('returns typed config for a valid environment', () => {
    const env = validateEnv(validEnv);

    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('test');
    expect(env.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(env.CORS_ORIGINS).toBe(validEnv.CORS_ORIGINS);
  });

  it('applies defaults for PORT and NODE_ENV', () => {
    const env = validateEnv({
      ...paymentEnv,
      DATABASE_URL: validEnv.DATABASE_URL,
      CORS_ORIGINS: validEnv.CORS_ORIGINS,
    });

    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('throws when CORS_ORIGINS is missing', () => {
    expect(() => validateEnv({ ...validEnv, CORS_ORIGINS: undefined })).toThrow(
      /CORS_ORIGINS/,
    );
  });

  it('throws when PORT is not a valid port number', () => {
    expect(() => validateEnv({ ...validEnv, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...validEnv, PORT: '70000' })).toThrow(/PORT/);
  });

  it('throws when NODE_ENV is not allowed', () => {
    expect(() => validateEnv({ ...validEnv, NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/,
    );
  });
});

describe('parseOrigins', () => {
  it('splits, trims and drops empty entries', () => {
    expect(parseOrigins(' http://a.test , ,https://b.test,')).toEqual([
      'http://a.test',
      'https://b.test',
    ]);
  });
});

describe('pricing variables', () => {
  const base = {
    ...paymentEnv,
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    CORS_ORIGINS: 'http://localhost:5173',
  };

  it('defaults fees and order limit', () => {
    const env = validateEnv(base);

    expect(env.BASE_FEE_CENTS).toBe(300000);
    expect(env.DELIVERY_FEE_CENTS).toBe(800000);
    expect(env.MAX_ORDER_QUANTITY).toBe(10);
  });

  it('accepts overrides and rejects negatives or zero limit', () => {
    expect(validateEnv({ ...base, BASE_FEE_CENTS: '100' }).BASE_FEE_CENTS).toBe(
      100,
    );
    expect(() => validateEnv({ ...base, DELIVERY_FEE_CENTS: '-5' })).toThrow(
      /DELIVERY_FEE_CENTS/,
    );
    expect(() => validateEnv({ ...base, MAX_ORDER_QUANTITY: '0' })).toThrow(
      /MAX_ORDER_QUANTITY/,
    );
  });
});

describe('database variables', () => {
  const base = {
    ...paymentEnv,
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    CORS_ORIGINS: 'http://localhost:5173',
  };

  it('defaults to no SSL and a pool of 10', () => {
    const env = validateEnv(base);

    expect(env.DATABASE_SSL).toBe('disable');
    expect(env.DATABASE_POOL_MAX).toBe(10);
  });

  it('accepts verify with a CA path and rejects unknown modes', () => {
    const env = validateEnv({
      ...base,
      DATABASE_SSL: 'verify',
      DATABASE_SSL_CA_PATH: '/c.pem',
    });

    expect(env.DATABASE_SSL).toBe('verify');
    expect(env.DATABASE_SSL_CA_PATH).toBe('/c.pem');
    expect(() => validateEnv({ ...base, DATABASE_SSL: 'on' })).toThrow(
      /DATABASE_SSL/,
    );
    expect(() => validateEnv({ ...base, DATABASE_POOL_MAX: '0' })).toThrow(
      /DATABASE_POOL_MAX/,
    );
  });
});

describe('payment provider variables', () => {
  it('requires the url and every key', () => {
    for (const key of Object.keys(paymentEnv)) {
      expect(() => validateEnv({ ...validEnv, [key]: undefined })).toThrow(
        new RegExp(key),
      );
    }
  });

  it('rejects an invalid url', () => {
    expect(() =>
      validateEnv({ ...validEnv, PAYMENT_API_URL: 'not a url' }),
    ).toThrow(/PAYMENT_API_URL/);
  });

  it('defaults the timeout and rejects a tiny one', () => {
    expect(validateEnv(validEnv).PAYMENT_TIMEOUT_MS).toBe(10000);
    expect(() => validateEnv({ ...validEnv, PAYMENT_TIMEOUT_MS: '5' })).toThrow(
      /PAYMENT_TIMEOUT_MS/,
    );
  });

  it('defaults the polling and claim settings', () => {
    const env = validateEnv(validEnv);

    expect(env.PAYMENT_POLL_ATTEMPTS).toBe(8);
    expect(env.PAYMENT_POLL_INTERVAL_MS).toBe(1000);
    expect(env.PAYMENT_CLAIM_TTL_MS).toBe(60000);
  });

  it.each([
    ['PAYMENT_POLL_ATTEMPTS', '0'],
    ['PAYMENT_POLL_INTERVAL_MS', '-1'],
    ['PAYMENT_CLAIM_TTL_MS', '10'],
  ])('rejects an out-of-range %s', (key, value) => {
    expect(() => validateEnv({ ...validEnv, [key]: value })).toThrow(
      new RegExp(key),
    );
  });

  it('defaults TRUST_PROXY_HOPS to 0 and bounds it', () => {
    expect(validateEnv(validEnv).TRUST_PROXY_HOPS).toBe(0);
    expect(
      validateEnv({ ...validEnv, TRUST_PROXY_HOPS: '1' }).TRUST_PROXY_HOPS,
    ).toBe(1);
    expect(() => validateEnv({ ...validEnv, TRUST_PROXY_HOPS: '-1' })).toThrow(
      /TRUST_PROXY_HOPS/,
    );
    expect(() => validateEnv({ ...validEnv, TRUST_PROXY_HOPS: '9' })).toThrow(
      /TRUST_PROXY_HOPS/,
    );
  });
});
