export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
  publicUrl: string | null;
  provider: string;
}

export interface FileStorage {
  upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile>;
  delete(storagePath: string): Promise<void>;
  getUrl(storagePath: string): string;
  generatePresignedUrl(storagePath: string, expiresInSeconds: number): Promise<string>;
  /** Generate a presigned PUT URL for direct client-to-storage upload. Not supported by local adapter. */
  generatePresignedUploadUrl?(originalName: string, mimeType: string, sizeBytes: number, ttl: number): Promise<PresignedUploadResult>;
}

export type UploadMeta = {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
};

export type StoredFile = {
  storagePath: string;
  publicUrl: string | null;
  provider: string;
  thumbnailPath?: string;
  thumbnailUrl?: string;
};

export type FileMeta = {
  id: string;
  originalName: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType: string;
  sizeBytes: number;
  provider: string;
  uploadedBy: string;
  folderId: string | null;
  folderName: string | null;
  thumbnailPath?: string | null;
  thumbnailUrl?: string | null;
  createdAt: Date;
};
