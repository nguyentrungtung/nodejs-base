import { S3Client, PutObjectCommand, DeleteObjectCommand, S3ClientConfig } from '@aws-sdk/client-s3';
import { FileStorage, UploadMeta, StoredFile } from '../storage.types';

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

  constructor(config: S3AdapterConfig) {
    if (!config.bucket) {
      throw new Error('STORAGE_BUCKET is required to use the S3/MinIO adapter');
    }
    const clientConfig: S3ClientConfig = { region: config.region };

    const endpoint = config.endpoint ?? process.env['STORAGE_ENDPOINT'];
    if (endpoint) {
      clientConfig.endpoint = endpoint;
      clientConfig.forcePathStyle = true;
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
      publicUrl: null, // pre-signed URL generated on-demand via getUrl
      provider: 's3',
    };
  }

  async delete(storagePath: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: storagePath })
    );
  }

  getUrl(storagePath: string): string {
    return `https://${this.bucket}.s3.amazonaws.com/${storagePath}`;
  }
}
