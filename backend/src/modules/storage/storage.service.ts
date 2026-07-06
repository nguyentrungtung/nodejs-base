import * as storageRepo from './storage.repository';
import { getStorageAdapter, getStorageAdapterForProvider } from './storage.factory';
import { UploadMeta } from './storage.types';
import { NotFoundException, UnprocessableException } from '@common/exception';
import { HttpException } from '@common/exception/http.exception';
import { config } from '@config/env.config';
import { generateThumbnail } from '@common/utils/file.util';
import { eventBus } from '@common/events/mitt-event-bus';
import { getUserStorageUsed } from '../user';
import { getSetting } from '../settings';

const ALLOWED_MIME_TYPES = new Set([
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Documents
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  // Video
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
  // Audio
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
]);

// Video files can be larger — up to 200 MB
const VIDEO_MAX_SIZE_BYTES = 200 * 1024 * 1024;

const PRESIGNED_URL_TTL_SECONDS = 3600; // 1 hour default

const MAX_FILE_SIZE_BYTES = config.storage.maxFileSizeMb * 1024 * 1024;

export async function uploadFile(
  file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  uploadedBy: string,
  folderId?: string | null
) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new UnprocessableException(`File type '${file.mimetype}' is not allowed`);
  }
  const isVideo = file.mimetype.startsWith('video/');
  const maxBytes = isVideo ? VIDEO_MAX_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
  const maxMb = isVideo ? 200 : config.storage.maxFileSizeMb;
  if (file.size > maxBytes) {
    throw new UnprocessableException(
      `File size exceeds the maximum allowed size of ${maxMb}MB`
    );
  }

  // Quota check
  const quotaSetting = await getSetting('storage.default_quota_bytes');
  const globalQuota = quotaSetting ? Number(quotaSetting.value) : 0;
  if (globalQuota > 0) {
    const used = await getUserStorageUsed(uploadedBy);
    if (Number(used) + file.size > globalQuota) {
      throw new HttpException(422, 'STORAGE_QUOTA_EXCEEDED', 'Storage quota exceeded');
    }
  }

  const adapter = await getStorageAdapter();
  const meta: UploadMeta = {
    originalName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    uploadedBy,
  };
  const stored = await adapter.upload(file.buffer, meta);

  let thumbnailPath: string | undefined;
  let thumbnailUrl: string | undefined;

  if (file.mimetype.startsWith('image/') && file.mimetype !== 'image/svg+xml') {
    try {
      const thumbBuffer = await generateThumbnail(file.buffer);
      const thumbMeta: UploadMeta = {
        originalName: `thumb_${file.originalname.replace(/\.[^.]+$/, '.webp')}`,
        mimeType: 'image/webp',
        sizeBytes: thumbBuffer.length,
        uploadedBy,
      };
      const storedThumb = await adapter.upload(thumbBuffer, thumbMeta);
      thumbnailPath = storedThumb.storagePath;
      thumbnailUrl = storedThumb.publicUrl ?? undefined;
    } catch {
      // thumbnail generation is non-fatal
    }
  }

  const record = await storageRepo.createFileRecord({
    originalName: file.originalname,
    storagePath: stored.storagePath,
    publicUrl: stored.publicUrl,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    provider: stored.provider,
    uploadedBy,
    folderId: folderId ?? null,
    thumbnailPath,
    thumbnailUrl,
  });

  eventBus.emit('storage.used', { userId: uploadedBy, bytes: file.size });
  return record;
}

export async function listFiles(params: {
  page: number;
  size: number;
  search?: string;
  category?: string;
  folderId?: string | null;
  cursor?: string;
}) {
  let mimeType: string | undefined;
  if (params.category === 'image') {
    mimeType = 'image/';
  } else if (params.category === 'document') {
    // handled differently — pass no mimeType prefix, filter in repo by non-image types
    // For simplicity, repo supports startsWith — so document filtering done in service
  }

  const mimePrefix =
    params.category === 'image' ? 'image/' :
    params.category === 'video' ? 'video/' :
    params.category === 'audio' ? 'audio/' :
    undefined;

  const result = await storageRepo.findFiles({
    page: params.page,
    size: params.size,
    search: params.search,
    mimeType: mimePrefix,
    folderId: params.folderId,
    cursor: params.cursor,
  });

  // document = everything that is not image/video/audio
  if (params.category === 'document') {
    const filtered = result.data.filter(
      (f) => !f.mimeType.startsWith('image/') && !f.mimeType.startsWith('video/') && !f.mimeType.startsWith('audio/')
    );
    return { data: filtered, total: filtered.length, nextCursor: null };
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
  if (file.thumbnailPath) {
    try {
      await adapter.delete(file.thumbnailPath);
    } catch {
      // thumbnail deletion is non-fatal
    }
  }
  await storageRepo.softDeleteFile(id);
  eventBus.emit('storage.freed', { userId: file.uploadedBy, bytes: file.sizeBytes });
}

export async function bulkDeleteFiles(ids: string[]): Promise<{ deleted: number; failed: string[] }> {
  if (ids.length === 0) return { deleted: 0, failed: [] };
  const files = await storageRepo.findFilesByIds(ids);
  const failed: string[] = [];
  await Promise.all(
    files.map(async (file) => {
      try {
        const adapter = await getStorageAdapterForProvider(file.provider);
        await adapter.delete(file.storagePath);
      } catch {
        failed.push(file.id);
      }
    })
  );
  const successIds = files.map((f) => f.id).filter((id) => !failed.includes(id));
  if (successIds.length > 0) await storageRepo.bulkSoftDeleteFiles(successIds);
  return { deleted: successIds.length, failed };
}

export async function bulkMoveFiles(
  ids: string[],
  folderId: string | null
): Promise<{ moved: number }> {
  if (ids.length === 0) return { moved: 0 };
  const count = await storageRepo.bulkMoveFiles(ids, folderId);
  return { moved: count };
}

export async function getStorageStats() {
  return storageRepo.getStorageStats();
}

export async function getPresignedUrl(
  id: string,
  expiresInSeconds: number = PRESIGNED_URL_TTL_SECONDS
): Promise<{ url: string; expiresAt: string }> {
  const file = await storageRepo.findFileById(id);
  if (!file) throw new NotFoundException('File not found');
  // If file already has a public URL (local or MinIO), just return it
  if (file.publicUrl) {
    return {
      url: file.publicUrl,
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  }
  const adapter = await getStorageAdapterForProvider(file.provider);
  const url = await adapter.generatePresignedUrl(file.storagePath, expiresInSeconds);
  return {
    url,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
  };
}
