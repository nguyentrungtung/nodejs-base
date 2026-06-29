import { redis } from '@common/cache/redis';
import { REDIS_SETTING_KEY_PREFIX } from '@common/constants/security.constant';
import { findByKey } from '../settings';
import { LocalFileStorageAdapter } from './adapters/local.adapter';
import { S3FileStorageAdapter } from './adapters/s3.adapter';
import { GcsFileStorageAdapter } from './adapters/gcs.adapter';
import { FileStorage } from './storage.types';
import { config } from '@config/env.config';

const ADAPTER_CACHE_TTL_MS = 60_000;

let cachedAdapter: FileStorage | null = null;
let cacheExpiresAt = 0;

export function invalidateStorageAdapterCache(): void {
  cachedAdapter = null;
  cacheExpiresAt = 0;
}

async function readStorageSetting(key: string): Promise<string> {
  const cached = await redis.get(`${REDIS_SETTING_KEY_PREFIX}${key}`);
  if (cached) {
    const parsed = JSON.parse(cached) as { value: unknown };
    return String(parsed.value ?? '');
  }
  const setting = await findByKey(key);
  return setting ? String(setting.value ?? '') : '';
}

async function buildAdapter(): Promise<FileStorage> {
  const provider = (await readStorageSetting('storage.provider')) || config.storage.provider;

  if (provider === 's3' || provider === 'minio') {
    const region = (await readStorageSetting('storage.region')) || process.env['AWS_REGION'] || 'us-east-1';
    const bucket =
      (await readStorageSetting('storage.bucket')) || config.storage.bucket || process.env['AWS_BUCKET'] || '';
    const endpoint = await readStorageSetting('storage.endpoint');
    const accessKey = await readStorageSetting('storage.access_key');
    const secretKey = await readStorageSetting('storage.secret_key');
    return new S3FileStorageAdapter({
      region,
      bucket,
      endpoint: endpoint || undefined,
      accessKey: accessKey || undefined,
      secretKey: secretKey || undefined,
    });
  }

  if (provider === 'gcs') {
    return new GcsFileStorageAdapter();
  }

  return new LocalFileStorageAdapter(config.storage.uploadDir, config.storage.baseUrl);
}

export async function getStorageAdapter(): Promise<FileStorage> {
  const now = Date.now();
  if (cachedAdapter && now < cacheExpiresAt) return cachedAdapter;
  cachedAdapter = await buildAdapter();
  cacheExpiresAt = now + ADAPTER_CACHE_TTL_MS;
  return cachedAdapter;
}

/**
 * Returns an adapter matched to the file's stored provider, not the current setting.
 * Used for deletion to avoid cross-provider mismatches (e.g. deleting a local file
 * after the system has switched to minio).
 */
export async function getStorageAdapterForProvider(provider: string): Promise<FileStorage> {
  if (provider === 's3' || provider === 'minio') {
    // Build an S3 adapter using current settings (bucket/endpoint still needed for delete)
    const region = (await readStorageSetting('storage.region')) || 'us-east-1';
    const bucket = (await readStorageSetting('storage.bucket')) || config.storage.bucket || '';
    const endpoint = await readStorageSetting('storage.endpoint');
    const accessKey = await readStorageSetting('storage.access_key');
    const secretKey = await readStorageSetting('storage.secret_key');
    return new S3FileStorageAdapter({
      region,
      bucket,
      endpoint: endpoint || undefined,
      accessKey: accessKey || undefined,
      secretKey: secretKey || undefined,
    });
  }
  if (provider === 'gcs') return new GcsFileStorageAdapter();
  return new LocalFileStorageAdapter(config.storage.uploadDir, config.storage.baseUrl);
}
