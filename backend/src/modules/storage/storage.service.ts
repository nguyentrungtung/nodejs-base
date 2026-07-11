import * as storageRepo from './storage.repository';
import * as shareRepo from './share.repository';
import { getStorageAdapter, getStorageAdapterForProvider, getActiveProvider } from './storage.factory';
import { UploadMeta } from './storage.types';
import { NotFoundException, UnprocessableException } from '@common/exception';
import { HttpException } from '@common/exception/http.exception';
import { config } from '@config/env.config';
import { generateThumbnail } from '@common/utils/file.util';
import { eventBus } from '@common/events/mitt-event-bus';
import { getUserStorageUsed } from '../user';
import { findByKey as findSettingByKey } from '../settings';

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

  // Quota check — findByKey returns null when not seeded; 0 means unlimited
  const quotaSetting = await findSettingByKey('storage.default_quota_bytes');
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
  // Map category to mimeType prefix for image/video/audio;
  // for 'document' and 'all', pass category directly so the repository applies the correct filter.
  const mimePrefix =
    params.category === 'image' ? 'image/' :
    params.category === 'video' ? 'video/' :
    params.category === 'audio' ? 'audio/' :
    undefined;

  return storageRepo.findFiles({
    page: params.page,
    size: params.size,
    search: params.search,
    mimeType: mimePrefix,
    category: params.category,
    folderId: params.folderId,
    cursor: params.cursor,
  });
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

  // P34 delete pipeline:
  // Step 1: Revoke all active share links so tokens stop resolving immediately
  await shareRepo.revokeAllByFileId(id);
  // Step 2: Delete physical file from storage backend (use file's original provider)
  const adapter = await getStorageAdapterForProvider(file.provider);
  await adapter.delete(file.storagePath);
  if (file.thumbnailPath) {
    try {
      await adapter.delete(file.thumbnailPath);
    } catch {
      // thumbnail deletion is non-fatal
    }
  }
  // Step 3: Soft-delete the DB record
  await storageRepo.softDeleteFile(id);
  eventBus.emit('storage.freed', { userId: file.uploadedBy, bytes: file.sizeBytes });
}

export async function bulkDeleteFiles(ids: string[]): Promise<{ deleted: number; failed: string[] }> {
  if (ids.length === 0) return { deleted: 0, failed: [] };
  const files = await storageRepo.findFilesByIds(ids);
  const failed: string[] = [];

  // Revoke all share links for these files upfront (non-fatal per file)
  await Promise.all(ids.map((id) => shareRepo.revokeAllByFileId(id).catch(() => {})));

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
  expiresInSeconds: number = config.storage.presignedUrlTtl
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

// ─── Presigned Upload (cloud providers only) ────────────────────────────────

/** Returns the active upload method so the frontend can choose the right upload path. */
export async function getUploadConfig(): Promise<{ method: 'multipart' | 'presigned'; provider: string }> {
  const provider = await getActiveProvider();
  const supportsPresigned = provider === 's3' || provider === 'minio' || provider === 'gcs';
  return { method: supportsPresigned ? 'presigned' : 'multipart', provider };
}

/**
 * Phase 1 of presigned upload: validate the file metadata, check quota,
 * then return a short-lived PUT URL for the client to upload directly to S3/GCS.
 */
export async function initiatePresignedUpload(dto: {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  folderId?: string | null;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string | null; provider: string; expiresAt: string }> {
  if (!ALLOWED_MIME_TYPES.has(dto.mimeType)) {
    throw new UnprocessableException(`File type '${dto.mimeType}' is not allowed`);
  }
  const isVideo = dto.mimeType.startsWith('video/');
  const maxBytes = isVideo ? VIDEO_MAX_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
  const maxMb = isVideo ? 200 : config.storage.maxFileSizeMb;
  if (dto.sizeBytes > maxBytes) {
    throw new UnprocessableException(`File size exceeds the maximum allowed size of ${maxMb}MB`);
  }

  const quotaSetting = await findSettingByKey('storage.default_quota_bytes');
  const globalQuota = quotaSetting ? Number(quotaSetting.value) : 0;
  if (globalQuota > 0) {
    const used = await getUserStorageUsed(dto.uploadedBy);
    if (Number(used) + dto.sizeBytes > globalQuota) {
      throw new HttpException(422, 'STORAGE_QUOTA_EXCEEDED', 'Storage quota exceeded');
    }
  }

  const adapter = await getStorageAdapter();
  if (typeof adapter.generatePresignedUploadUrl !== 'function') {
    throw new UnprocessableException('Current storage provider does not support presigned upload. Use POST /upload instead.');
  }

  const ttl = config.storage.presignedUrlTtl;
  const result = await adapter.generatePresignedUploadUrl(dto.originalName, dto.mimeType, dto.sizeBytes, ttl);
  return { ...result, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() };
}

/**
 * Phase 2 of presigned upload: after the client has PUT the file directly to S3/GCS,
 * record the metadata in the database and emit the domain event.
 * Thumbnail generation is skipped (no buffer available); add via background job if needed.
 */
export async function confirmPresignedUpload(dto: {
  key: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  folderId?: string | null;
  provider: string;
  publicUrl: string | null;
}): Promise<import('./storage.types').FileMeta> {
  const record = await storageRepo.createFileRecord({
    originalName: dto.originalName,
    storagePath: dto.key,
    publicUrl: dto.publicUrl,
    mimeType: dto.mimeType,
    sizeBytes: dto.sizeBytes,
    provider: dto.provider,
    uploadedBy: dto.uploadedBy,
    folderId: dto.folderId ?? null,
  });
  eventBus.emit('storage.used', { userId: dto.uploadedBy, bytes: dto.sizeBytes });
  return record;
}
