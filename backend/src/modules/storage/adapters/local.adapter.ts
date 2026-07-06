import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { FileStorage, UploadMeta, StoredFile } from '../storage.types';

export class LocalFileStorageAdapter implements FileStorage {
  private uploadDir: string;
  private baseUrl: string;

  constructor(uploadDir: string, baseUrl: string) {
    this.uploadDir = uploadDir;
    this.baseUrl = baseUrl;
  }

  async upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile> {
    const subDir = crypto.randomUUID();
    const dirPath = path.join(this.uploadDir, subDir);
    await fs.mkdir(dirPath, { recursive: true });
    // Sanitize filename — replace spaces and special chars with _
    const sanitized = meta.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(dirPath, sanitized);
    await fs.writeFile(filePath, buffer);
    const storagePath = path.join(subDir, sanitized);
    return {
      storagePath,
      publicUrl: `${this.baseUrl}/uploads/${storagePath}`,
      provider: 'local',
    };
  }

  async delete(storagePath: string): Promise<void> {
    const fullPath = path.join(this.uploadDir, storagePath);
    await fs.unlink(fullPath);
  }

  getUrl(storagePath: string): string {
    return `${this.baseUrl}/uploads/${storagePath}`;
  }

  async generatePresignedUrl(storagePath: string, _expiresInSeconds: number): Promise<string> {
    // Local files are always publicly accessible via direct URL
    return this.getUrl(storagePath);
  }
}
