// Runs before any test file is loaded, so module-level config validation sees these values.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.CORS_ORIGINS = 'http://allowed.test';
process.env.PAYMENT_API_URL = 'https://provider.test/v1';
process.env.PAYMENT_PUBLIC_KEY = 'pub_test_key';
process.env.PAYMENT_PRIVATE_KEY = 'prv_test_key';
process.env.PAYMENT_INTEGRITY_SECRET = 'integrity_test_secret';
process.env.PAYMENT_EVENTS_SECRET = 'events_test_secret';
process.env.LOG_LEVEL = 'silent';
