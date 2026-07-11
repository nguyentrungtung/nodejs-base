// Unit tests for storage.factory — tests provider selection, cache, and config fallback.
// All external I/O (redis, settings DB, adapters) is mocked so tests run offline.

// ─── Mocks (must be first) ────────────────────────────────────────────────────

const mockRedisGet = jest.fn();
const mockRedisSet = jest.fn();

jest.mock('@common/cache/redis', () => ({
  redis: {
    get: (...args: unknown[]) => mockRedisGet(...args),
    set: (...args: unknown[]) => mockRedisSet(...args),
  },
}));

const mockFindByKey = jest.fn();
// storage.factory imports findByKey from '../settings' (= src/modules/settings)
jest.mock('../../src/modules/settings', () => ({
  findByKey: (...args: unknown[]) => mockFindByKey(...args),
}));

const mockLocalUpload = jest.fn();
const mockLocalDelete = jest.fn();
const mockS3Upload = jest.fn();
const mockS3Delete = jest.fn();

// jest.fn() creates a proper constructor (regular function, not arrow) — safe to call with `new`
// Variables prefixed with `mock` (lowercase) bypass Jest's hoisting restriction
const mockLocalAdapter = jest.fn().mockImplementation(() => ({
  upload: mockLocalUpload,
  delete: mockLocalDelete,
  getUrl: jest.fn(),
}));

const mockS3Adapter = jest.fn().mockImplementation(() => ({
  upload: mockS3Upload,
  delete: mockS3Delete,
  getUrl: jest.fn(),
}));

jest.mock('../../src/modules/storage/adapters/local.adapter', () => ({
  LocalFileStorageAdapter: mockLocalAdapter,
}));

jest.mock('../../src/modules/storage/adapters/s3.adapter', () => ({
  S3FileStorageAdapter: mockS3Adapter,
}));

jest.mock('../../src/modules/storage/adapters/gcs.adapter', () => ({
  GcsFileStorageAdapter: jest.fn().mockImplementation(() => ({
    upload: jest.fn(),
    delete: jest.fn(),
    getUrl: jest.fn(),
  })),
}));

jest.mock('@config/env.config', () => ({
  config: {
    storage: {
      provider: 'local',
      region: 'us-east-1',
      endpoint: '',
      bucket: '',
      accessKey: '',
      secretKey: '',
      uploadDir: './uploads',
      maxFileSizeMb: 10,
      baseUrl: 'http://localhost:3000',
      folderMaxDepth: 10,
    },
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import {
  getStorageAdapter,
  getStorageAdapterForProvider,
  invalidateStorageAdapterCache,
} from '../../src/modules/storage/storage.factory';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Make redis.get return DB-like cached setting values for common storage keys. */
function mockDbSettings(overrides: Record<string, string | null> = {}) {
  const defaults: Record<string, string> = {
    'storage.provider': 'local',
    'storage.bucket': '',
    'storage.region': 'us-east-1',
    'storage.endpoint': '',
    'storage.access_key': '',
    'storage.secret_key': '',
  };
  const merged = { ...defaults, ...overrides };

  mockRedisGet.mockImplementation((redisKey: string) => {
    for (const [key, value] of Object.entries(merged)) {
      if (redisKey.includes(key)) {
        return Promise.resolve(value !== null ? JSON.stringify({ value }) : null);
      }
    }
    return Promise.resolve(null);
  });
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  // Reset in-memory adapter cache between tests so each test starts fresh
  invalidateStorageAdapterCache();
  mockFindByKey.mockResolvedValue(null); // DB fallback returns nothing by default
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('StorageFactory', () => {

  // ── getStorageAdapter — provider selection ─────────────────────────────────

  describe('getStorageAdapter — provider selection', () => {
    it('returns LocalFileStorageAdapter when provider=local', async () => {
      mockDbSettings({ 'storage.provider': 'local' });

      const adapter = await getStorageAdapter();

      expect(mockLocalAdapter).toHaveBeenCalledTimes(1);
      expect(mockS3Adapter).not.toHaveBeenCalled();
      expect(adapter).toBeDefined();
    });

    it('returns S3FileStorageAdapter when provider=minio', async () => {
      mockDbSettings({
        'storage.provider': 'minio',
        'storage.bucket': 'myapp-uploads',
        'storage.endpoint': 'http://localhost:9000',
        'storage.access_key': 'minioadmin',
        'storage.secret_key': 'minioadmin',
      });

      const adapter = await getStorageAdapter();

      expect(mockS3Adapter).toHaveBeenCalledTimes(1);
      expect(mockLocalAdapter).not.toHaveBeenCalled();
      expect(adapter).toBeDefined();
    });

    it('returns S3FileStorageAdapter when provider=s3', async () => {
      mockDbSettings({
        'storage.provider': 's3',
        'storage.bucket': 'prod-bucket',
        'storage.access_key': 'AKIAIOSFODNN7',
        'storage.secret_key': 'wJalrXUtnFEMI',
      });

      const adapter = await getStorageAdapter();

      expect(mockS3Adapter).toHaveBeenCalledTimes(1);
      expect(adapter).toBeDefined();
    });

    it('passes endpoint, accessKey, and secretKey to S3 adapter for MinIO', async () => {
      mockDbSettings({
        'storage.provider': 'minio',
        'storage.bucket': 'myapp-uploads',
        'storage.endpoint': 'http://localhost:9000',
        'storage.access_key': 'minioadmin',
        'storage.secret_key': 'minioadmin',
        'storage.region': 'us-east-1',
      });

      await getStorageAdapter();

      expect(mockS3Adapter).toHaveBeenCalledWith(expect.objectContaining({
        endpoint: 'http://localhost:9000',
        accessKey: 'minioadmin',
        secretKey: 'minioadmin',
        bucket: 'myapp-uploads',
        region: 'us-east-1',
      }));
    });

    it('passes undefined endpoint for AWS S3 (no custom endpoint)', async () => {
      mockDbSettings({
        'storage.provider': 's3',
        'storage.bucket': 'prod-bucket',
        'storage.endpoint': '', // empty string → undefined in adapter
        'storage.access_key': 'AKIA',
        'storage.secret_key': 'secret',
      });

      await getStorageAdapter();

      expect(mockS3Adapter).toHaveBeenCalledWith(expect.objectContaining({
        endpoint: undefined,
      }));
    });
  });

  // ── getStorageAdapter — config fallback ────────────────────────────────────

  describe('getStorageAdapter — config fallback', () => {
    it('falls back to config.storage.provider when DB returns empty', async () => {
      // All redis/DB calls return empty (null), config.storage.provider='local'
      mockRedisGet.mockResolvedValue(null);
      mockFindByKey.mockResolvedValue(null);

      await getStorageAdapter();

      // config.storage.provider = 'local' → should create local adapter
      expect(mockLocalAdapter).toHaveBeenCalledTimes(1);
    });
  });

  // ── getStorageAdapter — cache behaviour ────────────────────────────────────

  describe('getStorageAdapter — caching', () => {
    it('returns the same adapter instance on repeated calls within the TTL', async () => {
      mockDbSettings({ 'storage.provider': 'local' });

      const adapter1 = await getStorageAdapter();
      const adapter2 = await getStorageAdapter();

      // Only built once; redis should only be hit once per setting key on first call
      expect(mockLocalAdapter).toHaveBeenCalledTimes(1);
      expect(adapter1).toBe(adapter2);
    });

    it('rebuilds the adapter after invalidateStorageAdapterCache()', async () => {
      mockDbSettings({ 'storage.provider': 'local' });

      await getStorageAdapter(); // build #1
      invalidateStorageAdapterCache();
      await getStorageAdapter(); // build #2 — cache cleared

      expect(mockLocalAdapter).toHaveBeenCalledTimes(2);
    });

    it('rebuilds when the cached adapter is reset between tests (pre-condition)', async () => {
      mockDbSettings({ 'storage.provider': 'local' });

      const adapter = await getStorageAdapter();
      expect(adapter).toBeDefined();
      // invalidateStorageAdapterCache is called in beforeEach, so each test starts fresh
    });
  });

  // ── getStorageAdapterForProvider ───────────────────────────────────────────

  describe('getStorageAdapterForProvider', () => {
    it('returns LocalFileStorageAdapter for provider="local"', async () => {
      mockDbSettings({});

      await getStorageAdapterForProvider('local');

      expect(mockLocalAdapter).toHaveBeenCalledTimes(1);
      expect(mockS3Adapter).not.toHaveBeenCalled();
    });

    it('returns S3FileStorageAdapter for provider="s3"', async () => {
      mockDbSettings({
        'storage.bucket': 'prod-bucket',
        'storage.access_key': 'AKIA',
        'storage.secret_key': 'secret',
      });

      await getStorageAdapterForProvider('s3');

      expect(mockS3Adapter).toHaveBeenCalledTimes(1);
    });

    it('returns S3FileStorageAdapter for provider="minio" (cross-provider delete use-case)', async () => {
      mockDbSettings({
        'storage.bucket': 'myapp-uploads',
        'storage.endpoint': 'http://localhost:9000',
        'storage.access_key': 'minioadmin',
        'storage.secret_key': 'minioadmin',
      });

      await getStorageAdapterForProvider('minio');

      expect(mockS3Adapter).toHaveBeenCalledTimes(1);
      expect(mockLocalAdapter).not.toHaveBeenCalled();
    });

    it('does NOT use the in-memory cache (always builds fresh)', async () => {
      mockDbSettings({ 'storage.bucket': 'b', 'storage.access_key': 'a', 'storage.secret_key': 's' });

      await getStorageAdapterForProvider('s3');
      await getStorageAdapterForProvider('s3');

      // getStorageAdapterForProvider always builds a new adapter per call
      expect(mockS3Adapter).toHaveBeenCalledTimes(2);
    });
  });
});
