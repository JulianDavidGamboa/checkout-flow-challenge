// Runs before any test file is loaded, so module-level config validation sees these values.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.CORS_ORIGINS = 'http://allowed.test';
