import { parseOrigins, validateEnv } from './env.validation';

const validEnv = {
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
