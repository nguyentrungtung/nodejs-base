export interface FileStorage {
  upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile>;
  delete(storagePath: string): Promise<void>;
  getUrl(storagePath: string): string;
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
  createdAt: Date;
};
