// IMPORTANT: Set ALL env vars BEFORE any imports (env.config.ts validates at import time)

process.env['NODE_ENV'] = 'test';
process.env['APP_ENV'] = 'test';
process.env['APP_PORT'] = '3001';
process.env['LOG_LEVEL'] = 'silent';
process.env['QUEUE_DRIVER'] = 'memory';
process.env['STORAGE_PROVIDER'] = 'local';
process.env['UPLOAD_DIR'] = '/tmp/test-uploads';
process.env['MAX_FILE_SIZE_MB'] = '10';
process.env['BASE_URL'] = 'http://localhost:3001';
process.env['CORS_ORIGINS'] = 'http://localhost:5173';

// Use test DB — fall back to a placeholder so unit tests (which mock Prisma) don't crash
process.env['DATABASE_URL'] =
  process.env['TEST_DATABASE_URL'] ??
  'postgresql://postgres:postgres@localhost:5433/myapp_test';

process.env['REDIS_URL'] = process.env['REDIS_URL'] ?? 'redis://localhost:6379';

// Placeholder JWT keys — unit tests mock jwt.util; integration tests supply real keys via .env
if (!process.env['JWT_PRIVATE_KEY_BASE64']) {
  process.env['JWT_PRIVATE_KEY_BASE64'] = 'placeholder';
  process.env['JWT_PUBLIC_KEY_BASE64'] = 'placeholder';
}

process.env['JWT_ACCESS_TOKEN_EXPIRY'] = '15m';
process.env['JWT_REFRESH_TOKEN_EXPIRY'] = '7d';
