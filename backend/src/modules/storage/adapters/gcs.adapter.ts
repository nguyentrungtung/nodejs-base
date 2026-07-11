import { Storage, Bucket } from '@google-cloud/storage';
import { FileStorage, UploadMeta, StoredFile, PresignedUploadResult } from '../storage.types';

export interface GcsAdapterConfig {
  bucket: string;
  projectId?: string;
  keyFilename?: string;
  isPublic?: boolean;
}

export class GcsFileStorageAdapter implements FileStorage {
  private bucket: Bucket;
  private isPublic: boolean;

  constructor(cfg: GcsAdapterConfig) {
    if (!cfg.bucket) {
      throw new Error('GCS_BUCKET is required to use the GCS adapter');
    }
    const storage = new Storage({
      projectId: cfg.projectId,
      keyFilename: cfg.keyFilename,
    });
    this.bucket = storage.bucket(cfg.bucket);
    this.isPublic = cfg.isPublic ?? false;
  }

  async upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile> {
    const key = `uploads/${Date.now()}-${meta.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const file = this.bucket.file(key);
    await file.save(buffer, {
      metadata: { contentType: meta.mimeType },
      resumable: false,
    });
    const publicUrl = this.isPublic
      ? `https://storage.googleapis.com/${this.bucket.name}/${key}`
      : null;
    return { storagePath: key, publicUrl, provider: 'gcs' };
  }

  async delete(storagePath: string): Promise<void> {
    await this.bucket.file(storagePath).delete({ ignoreNotFound: true });
  }

  getUrl(storagePath: string): string {
    if (this.isPublic) {
      return `https://storage.googleapis.com/${this.bucket.name}/${storagePath}`;
    }
    return '';
  }

  async generatePresignedUrl(storagePath: string, expiresInSeconds: number): Promise<string> {
    const [url] = await this.bucket.file(storagePath).getSignedUrl({
      action: 'read',
      expires: Date.now() + expiresInSeconds * 1000,
    });
    return url;
  }

  async generatePresignedUploadUrl(originalName: string, mimeType: string, _sizeBytes: number, ttl: number): Promise<PresignedUploadResult> {
    const key = `uploads/${Date.now()}-${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const [uploadUrl] = await this.bucket.file(key).getSignedUrl({
      action: 'write',
      expires: Date.now() + ttl * 1000,
      contentType: mimeType,
    });
    const publicUrl = this.isPublic
      ? `https://storage.googleapis.com/${this.bucket.name}/${key}`
      : null;
    return { uploadUrl, key, publicUrl, provider: 'gcs' };
  }
}
