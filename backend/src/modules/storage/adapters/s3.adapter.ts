import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, S3ClientConfig } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { FileStorage, UploadMeta, StoredFile, PresignedUploadResult } from '../storage.types';

export interface S3AdapterConfig {
  region: string;
  bucket: string;
  endpoint?: string;
  accessKey?: string;
  secretKey?: string;
}

export class S3FileStorageAdapter implements FileStorage {
  private client: S3Client;
  private bucket: string;
  private endpoint: string | undefined;

  constructor(config: S3AdapterConfig) {
    if (!config.bucket) {
      throw new Error('STORAGE_BUCKET is required to use the S3/MinIO adapter');
    }
    const clientConfig: S3ClientConfig = { region: config.region };

    const endpoint = config.endpoint ?? process.env['STORAGE_ENDPOINT'];
    if (endpoint) {
      clientConfig.endpoint = endpoint;
      clientConfig.forcePathStyle = true;
      this.endpoint = endpoint.replace(/\/$/, ''); // strip trailing slash
    }

    const accessKey = config.accessKey ?? process.env['STORAGE_ACCESS_KEY'];
    const secretKey = config.secretKey ?? process.env['STORAGE_SECRET_KEY'];
    if (accessKey && secretKey) {
      clientConfig.credentials = { accessKeyId: accessKey, secretAccessKey: secretKey };
    }

    this.client = new S3Client(clientConfig);
    this.bucket = config.bucket;
  }

  async upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile> {
    const key = `uploads/${Date.now()}-${meta.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: meta.mimeType,
      })
    );
    return {
      storagePath: key,
      // For minio (has custom endpoint): return direct public URL
      // For AWS S3: leave null — signed URLs generated on demand via getUrl
      publicUrl: this.endpoint ? `${this.endpoint}/${this.bucket}/${key}` : null,
      provider: 's3',
    };
  }

  async delete(storagePath: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: storagePath })
    );
  }

  getUrl(storagePath: string): string {
    if (this.endpoint) {
      // MinIO path-style: http://localhost:9000/bucket/key
      return `${this.endpoint}/${this.bucket}/${storagePath}`;
    }
    // AWS S3 virtual-hosted style
    return `https://${this.bucket}.s3.amazonaws.com/${storagePath}`;
  }

  async generatePresignedUrl(storagePath: string, expiresInSeconds: number): Promise<string> {
    if (this.endpoint) {
      // MinIO: already has public URL
      return this.getUrl(storagePath);
    }
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: storagePath });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  async generatePresignedUploadUrl(originalName: string, mimeType: string, _sizeBytes: number, ttl: number): Promise<PresignedUploadResult> {
    const key = `uploads/${Date.now()}-${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: mimeType });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: ttl });
    const publicUrl = this.endpoint ? `${this.endpoint}/${this.bucket}/${key}` : null;
    return { uploadUrl, key, publicUrl, provider: 's3' };
  }
}
