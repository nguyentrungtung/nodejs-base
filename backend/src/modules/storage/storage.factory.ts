import { redis } from '@common/cache/redis';
import { REDIS_SETTING_KEY_PREFIX } from '@common/constants/security.constant';
import { findByKey } from '../settings';
import { LocalFileStorageAdapter } from './adapters/local.adapter';
import { S3FileStorageAdapter } from './adapters/s3.adapter';
import { GcsFileStorageAdapter } from './adapters/gcs.adapter';
import { FileStorage } from './storage.types';
import { config } from '@config/env.config';

// Redis key holding the current config version (timestamp string).
// All app instances share this — when it changes, every instance rebuilds on next request.
const STORAGE_CONFIG_VERSION_KEY = 'storage:config-version';

// Adapter SDK instances live in RAM (not serializable to Redis).
// Redis governs WHEN to rebuild; the instance itself stays process-local.
let cachedAdapter: FileStorage | null = null;
let cachedConfigVersion: string | null = null;

export async function invalidateStorageAdapterCache(): Promise<void> {
  const version = Date.now().toString();
  await redis.set(STORAGE_CONFIG_VERSION_KEY, version, 'EX', 3600);
  cachedAdapter = null;
  cachedConfigVersion = null;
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
    const region = (await readStorageSetting('storage.region')) || config.storage.region;
    const bucket = (await readStorageSetting('storage.bucket')) || config.storage.bucket;
    const endpoint = (await readStorageSetting('storage.endpoint')) || config.storage.endpoint || '';
    const accessKey = (await readStorageSetting('storage.access_key')) || config.storage.accessKey || '';
    const secretKey = (await readStorageSetting('storage.secret_key')) || config.storage.secretKey || '';
    return new S3FileStorageAdapter({
      region,
      bucket,
      endpoint: endpoint || undefined,
      accessKey: accessKey || undefined,
      secretKey: secretKey || undefined,
    });
  }

  if (provider === 'gcs') {
    const gcsBucket = (await readStorageSetting('storage.gcs_bucket')) || config.storage.gcsBucket;
    const gcsProjectId = (await readStorageSetting('storage.gcs_project_id')) || config.storage.gcsProjectId || '';
    const gcsKeyPath = (await readStorageSetting('storage.gcs_key_path')) || config.storage.googleApplicationCredentials || '';
    return new GcsFileStorageAdapter({
      bucket: gcsBucket,
      projectId: gcsProjectId || undefined,
      keyFilename: gcsKeyPath || undefined,
    });
  }

  return new LocalFileStorageAdapter(config.storage.uploadDir, config.storage.baseUrl);
}

export async function getActiveProvider(): Promise<string> {
  return (await readStorageSetting('storage.provider')) || config.storage.provider;
}

export async function getStorageAdapter(): Promise<FileStorage> {
  const currentVersion = await redis.get(STORAGE_CONFIG_VERSION_KEY);
  if (cachedAdapter && currentVersion === cachedConfigVersion) return cachedAdapter;
  cachedAdapter = await buildAdapter();
  cachedConfigVersion = currentVersion;
  return cachedAdapter;
}

/**
 * Returns an adapter matched to the file's stored provider, not the current setting.
 * Used for deletion to avoid cross-provider mismatches (e.g. deleting a local file
 * after the system has switched to minio).
 */
export async function getStorageAdapterForProvider(provider: string): Promise<FileStorage> {
  if (provider === 's3' || provider === 'minio') {
    const region = (await readStorageSetting('storage.region')) || config.storage.region;
    const bucket = (await readStorageSetting('storage.bucket')) || config.storage.bucket;
    const endpoint = (await readStorageSetting('storage.endpoint')) || config.storage.endpoint || '';
    const accessKey = (await readStorageSetting('storage.access_key')) || config.storage.accessKey || '';
    const secretKey = (await readStorageSetting('storage.secret_key')) || config.storage.secretKey || '';
    return new S3FileStorageAdapter({
      region,
      bucket,
      endpoint: endpoint || undefined,
      accessKey: accessKey || undefined,
      secretKey: secretKey || undefined,
    });
  }
  if (provider === 'gcs') {
    const gcsBucket = (await readStorageSetting('storage.gcs_bucket')) || config.storage.gcsBucket;
    const gcsProjectId = (await readStorageSetting('storage.gcs_project_id')) || config.storage.gcsProjectId || '';
    const gcsKeyPath = (await readStorageSetting('storage.gcs_key_path')) || config.storage.googleApplicationCredentials || '';
    return new GcsFileStorageAdapter({
      bucket: gcsBucket,
      projectId: gcsProjectId || undefined,
      keyFilename: gcsKeyPath || undefined,
    });
  }
  return new LocalFileStorageAdapter(config.storage.uploadDir, config.storage.baseUrl);
}
