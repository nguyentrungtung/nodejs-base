import * as storageRepo from './storage.repository';
import { getStorageAdapter, getStorageAdapterForProvider } from './storage.factory';
import { UploadMeta } from './storage.types';
import { NotFoundException } from '@common/exception';
import { UnprocessableException } from '@common/exception';
import { config } from '@config/env.config';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
]);

const MAX_FILE_SIZE_BYTES = config.storage.maxFileSizeMb * 1024 * 1024;

export async function uploadFile(
  file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  uploadedBy: string,
  folderId?: string | null
) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new UnprocessableException(`File type '${file.mimetype}' is not allowed`);
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new UnprocessableException(
      `File size exceeds the maximum allowed size of ${config.storage.maxFileSizeMb}MB`
    );
  }

  const adapter = await getStorageAdapter();
  const meta: UploadMeta = {
    originalName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    uploadedBy,
  };
  const stored = await adapter.upload(file.buffer, meta);
  return storageRepo.createFileRecord({
    originalName: file.originalname,
    storagePath: stored.storagePath,
    publicUrl: stored.publicUrl,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    provider: stored.provider,
    uploadedBy,
    folderId: folderId ?? null,
  });
}

export async function listFiles(params: {
  page: number;
  size: number;
  search?: string;
  category?: string;
  folderId?: string | null;
}) {
  let mimeType: string | undefined;
  if (params.category === 'image') {
    mimeType = 'image/';
  } else if (params.category === 'document') {
    // handled differently — pass no mimeType prefix, filter in repo by non-image types
    // For simplicity, repo supports startsWith — so document filtering done in service
  }

  const result = await storageRepo.findFiles({
    page: params.page,
    size: params.size,
    search: params.search,
    mimeType: params.category === 'image' ? 'image/' : undefined,
    folderId: params.folderId,
  });

  // If category=document, filter out images post-query (small pages, acceptable trade-off)
  if (params.category === 'document') {
    const filtered = result.data.filter((f) => !f.mimeType.startsWith('image/'));
    return { data: filtered, total: filtered.length };
  }

  return result;
}

export async function getFileMeta(id: string) {
  const file = await storageRepo.findFileById(id);
  if (!file) throw new NotFoundException('File not found');
  return file;
}

export async function updateFileMeta(
  id: string,
  data: { originalName?: string; folderId?: string | null }
) {
  const file = await storageRepo.findFileById(id);
  if (!file) throw new NotFoundException('File not found');
  return storageRepo.updateFileMeta(id, data);
}

export async function deleteFile(id: string) {
  const file = await storageRepo.findFileById(id);
  if (!file) throw new NotFoundException('File not found');
  // Use the file's own provider so deletion targets the correct backend
  // (avoids cross-provider mismatch when switching between local and minio)
  const adapter = await getStorageAdapterForProvider(file.provider);
  await adapter.delete(file.storagePath);
  await storageRepo.softDeleteFile(id);
}
