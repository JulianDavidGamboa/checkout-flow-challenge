import { databaseSettingsFromEnv, toPgPoolConfig } from './database.config';

const URL_BASE = 'postgresql://app:p%40ss@db.example.com:5432/checkout';

describe('databaseSettingsFromEnv', () => {
  it('applies safe local defaults', () => {
    expect(databaseSettingsFromEnv({ DATABASE_URL: URL_BASE })).toEqual({
      url: URL_BASE,
      ssl: 'disable',
      sslCaPath: undefined,
      poolMax: 10,
    });
  });

  it('coerces string values coming from process.env', () => {
    const settings = databaseSettingsFromEnv({
      DATABASE_URL: URL_BASE,
      DATABASE_SSL: 'verify',
      DATABASE_SSL_CA_PATH: '/certs/rds.pem',
      DATABASE_POOL_MAX: '5',
    });

    expect(settings).toMatchObject({
      ssl: 'verify',
      sslCaPath: '/certs/rds.pem',
      poolMax: 5,
    });
  });

  it('requires DATABASE_URL', () => {
    expect(() => databaseSettingsFromEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects an unknown SSL mode', () => {
    expect(() =>
      databaseSettingsFromEnv({ DATABASE_URL: URL_BASE, DATABASE_SSL: 'on' }),
    ).toThrow(/DATABASE_SSL/);
  });

  it.each(['0', '-1', 'abc', '1.5'])('rejects pool size %p', (value) => {
    expect(() =>
      databaseSettingsFromEnv({
        DATABASE_URL: URL_BASE,
        DATABASE_POOL_MAX: value,
      }),
    ).toThrow(/DATABASE_POOL_MAX/);
  });

  it('refuses a CA path unless certificates are verified', () => {
    expect(() =>
      databaseSettingsFromEnv({
        DATABASE_URL: URL_BASE,
        DATABASE_SSL: 'no-verify',
        DATABASE_SSL_CA_PATH: '/certs/rds.pem',
      }),
    ).toThrow(/DATABASE_SSL_CA_PATH/);
  });
});

describe('toPgPoolConfig', () => {
  const settings = (overrides = {}) => ({
    url: URL_BASE,
    ssl: 'disable' as const,
    sslCaPath: undefined,
    poolMax: 10,
    ...overrides,
  });

  it('disables SSL for local development', () => {
    expect(toPgPoolConfig(settings())).toEqual({
      connectionString: URL_BASE,
      ssl: false,
      max: 10,
    });
  });

  it('verifies the server certificate using the default trust store', () => {
    expect(toPgPoolConfig(settings({ ssl: 'verify' })).ssl).toEqual({
      rejectUnauthorized: true,
    });
  });

  it('verifies against a CA bundle read from disk', () => {
    const readFile = jest.fn().mockReturnValue('PEM-CONTENT');

    const config = toPgPoolConfig(
      settings({ ssl: 'verify', sslCaPath: '/certs/rds.pem' }),
      readFile,
    );

    expect(readFile).toHaveBeenCalledWith('/certs/rds.pem');
    expect(config.ssl).toEqual({ rejectUnauthorized: true, ca: 'PEM-CONTENT' });
  });

  it('encrypts without verifying only when explicitly asked', () => {
    expect(toPgPoolConfig(settings({ ssl: 'no-verify' })).ssl).toEqual({
      rejectUnauthorized: false,
    });
  });

  it('strips URL ssl parameters so the explicit setting is the single source of truth', () => {
    const url = `${URL_BASE}?sslmode=require&sslrootcert=/x.pem&application_name=checkout`;

    const config = toPgPoolConfig(settings({ url, ssl: 'verify' }));

    expect(config.connectionString).toBe(
      `${URL_BASE}?application_name=checkout`,
    );
  });

  it('passes the pool size through', () => {
    expect(toPgPoolConfig(settings({ poolMax: 3 })).max).toBe(3);
  });
});
