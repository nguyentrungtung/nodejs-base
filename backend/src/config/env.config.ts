import { z } from 'zod';

const envSchema = z.object({
  // App
  APP_PORT: z.string().default('3000').transform(Number),
  APP_ENV: z.enum(['development', 'production', 'test']).default('development'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.string().default('info'),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().optional(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // JWT RS256
  JWT_PRIVATE_KEY_BASE64: z.string().optional(),
  JWT_PUBLIC_KEY_BASE64: z.string().optional(),
  JWT_ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_TOKEN_EXPIRY: z.string().default('7d'),

  // Storage — general
  STORAGE_PROVIDER: z.enum(['local', 's3', 'minio', 'gcs']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_FILE_SIZE_MB: z.string().default('10').transform(Number),
  BASE_URL: z.string().default('http://localhost:3000'),
  FOLDER_MAX_DEPTH: z.string().default('10').transform(Number),
  SHARE_LINK_EXPIRY_DAYS: z.string().default('7').transform(Number),
  STORAGE_PRESIGNED_URL_TTL: z.string().default('3600').transform(Number),
  // Storage — S3 / MinIO (required when STORAGE_PROVIDER=s3 or minio)
  STORAGE_REGION: z.string().default('us-east-1'),
  STORAGE_ENDPOINT: z.string().optional(),
  STORAGE_BUCKET: z.string().default(''),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
  // Storage — GCS (required when STORAGE_PROVIDER=gcs)
  GCS_BUCKET: z.string().default(''),
  GCS_PROJECT_ID: z.string().optional(),
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:5173'),

  // Queue
  QUEUE_DRIVER: z.enum(['bullmq', 'memory']).default('bullmq'),

  // Shell script runner — off by default; requires explicit opt-in per environment
  SHELL_SCRIPT_ENABLED: z.string().default('false').transform((v) => v === 'true'),
  // Absolute path to the directory that shell scripts must reside in
  SCRIPTS_BASE_DIR: z.string().default('./scripts/scheduled'),

  // Rate limiting
  RATE_LIMIT_AUTH_MAX: z.string().default('10').transform(Number),
  RATE_LIMIT_PUBLIC_MAX: z.string().default('100').transform(Number),
  RATE_LIMIT_AUTHENTICATED_MAX: z.string().default('500').transform(Number),

  // Webhook & Integration Platform
  WEBHOOK_ENCRYPTION_KEY: z.string().optional(), // 32-byte hex for AES-256-GCM connector config encryption

  // OAuth
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  FACEBOOK_APP_ID: z.string().optional(),
  FACEBOOK_APP_SECRET: z.string().optional(),
  OAUTH_CALLBACK_BASE_URL: z.string().default('http://localhost:3000'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  OAUTH_STATE_SECRET: z.string().default('changeme-random-secret'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = {
  port: parsed.data.APP_PORT,
  env: parsed.data.APP_ENV,
  nodeEnv: parsed.data.NODE_ENV,
  logLevel: parsed.data.LOG_LEVEL,
  isDev: parsed.data.APP_ENV === 'development',
  isTest: parsed.data.APP_ENV === 'test',
  isProd: parsed.data.APP_ENV === 'production',

  db: {
    url: parsed.data.DATABASE_URL,
    testUrl: parsed.data.TEST_DATABASE_URL,
  },

  redis: {
    url: parsed.data.REDIS_URL,
  },

  jwt: {
    privateKeyBase64: parsed.data.JWT_PRIVATE_KEY_BASE64 ?? '',
    publicKeyBase64: parsed.data.JWT_PUBLIC_KEY_BASE64 ?? '',
    accessTokenExpiry: parsed.data.JWT_ACCESS_TOKEN_EXPIRY,
    refreshTokenExpiry: parsed.data.JWT_REFRESH_TOKEN_EXPIRY,
  },

  storage: {
    provider: parsed.data.STORAGE_PROVIDER,
    uploadDir: parsed.data.UPLOAD_DIR,
    maxFileSizeMb: parsed.data.MAX_FILE_SIZE_MB,
    baseUrl: parsed.data.BASE_URL,
    folderMaxDepth: parsed.data.FOLDER_MAX_DEPTH,
    shareLinkExpiryDays: parsed.data.SHARE_LINK_EXPIRY_DAYS,
    presignedUrlTtl: parsed.data.STORAGE_PRESIGNED_URL_TTL,
    region: parsed.data.STORAGE_REGION,
    endpoint: parsed.data.STORAGE_ENDPOINT,
    bucket: parsed.data.STORAGE_BUCKET,
    accessKey: parsed.data.STORAGE_ACCESS_KEY,
    secretKey: parsed.data.STORAGE_SECRET_KEY,
    gcsBucket: parsed.data.GCS_BUCKET,
    gcsProjectId: parsed.data.GCS_PROJECT_ID,
    googleApplicationCredentials: parsed.data.GOOGLE_APPLICATION_CREDENTIALS,
  },

  cors: {
    origins: parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()),
  },

  queue: {
    driver: parsed.data.QUEUE_DRIVER,
  },

  shellScript: {
    enabled: parsed.data.SHELL_SCRIPT_ENABLED,
    baseDir: parsed.data.SCRIPTS_BASE_DIR,
  },

  rateLimit: {
    auth: { max: parsed.data.RATE_LIMIT_AUTH_MAX, windowMs: 60_000 },
    public: { max: parsed.data.RATE_LIMIT_PUBLIC_MAX, windowMs: 60_000 },
    authenticated: { max: parsed.data.RATE_LIMIT_AUTHENTICATED_MAX, windowMs: 60_000 },
  },

  webhook: {
    encryptionKey: parsed.data.WEBHOOK_ENCRYPTION_KEY ?? '',
  },

  oauth: {
    google: {
      clientId: parsed.data.GOOGLE_CLIENT_ID ?? '',
      clientSecret: parsed.data.GOOGLE_CLIENT_SECRET ?? '',
    },
    facebook: {
      appId: parsed.data.FACEBOOK_APP_ID ?? '',
      appSecret: parsed.data.FACEBOOK_APP_SECRET ?? '',
    },
    callbackBaseUrl: parsed.data.OAUTH_CALLBACK_BASE_URL,
    frontendUrl: parsed.data.FRONTEND_URL,
    stateSecret: parsed.data.OAUTH_STATE_SECRET,
  },
} as const;

export type Config = typeof config;
