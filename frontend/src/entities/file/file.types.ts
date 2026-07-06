export type FileCategory = 'all' | 'image' | 'document' | 'video' | 'audio';

export interface FileMeta {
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
  thumbnailUrl?: string | null;
  thumbnailPath?: string | null;
  createdAt: string;
}

export interface FileFilterParams {
  page: number;
  size: number;
  search?: string;
  category?: FileCategory;
  folderId?: string | null;
  sort?: 'createdAt:desc' | 'createdAt:asc' | 'originalName:asc';
}

export interface UpdateFileDto {
  originalName?: string;
  folderId?: string | null;
}
