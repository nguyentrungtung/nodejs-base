import crypto from 'crypto';
import * as shareRepo from './share.repository';
import * as storageRepo from './storage.repository';
import { getStorageAdapterForProvider } from './storage.factory';
import { NotFoundException } from '@common/exception';
import { HttpException } from '@common/exception/http.exception';
import { config } from '@config/env.config';

const TOKEN_BYTES = 32; // 64 hex chars

export async function createShareLink(
  fileId: string,
  createdBy: string,
  expiryDays = config.storage.shareLinkExpiryDays
) {
  const file = await storageRepo.findFileById(fileId);
  if (!file) throw new NotFoundException('File not found');

  const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

  const link = await shareRepo.createShareLink({ fileId, token, expiresAt, createdBy });
  return { token, expiresAt: link.expiresAt, shareUrl: `/share/${token}` };
}

export async function revokeShareLink(fileId: string, token: string) {
  const link = await shareRepo.findShareLinkByToken(token);
  if (!link) throw new NotFoundException('Share link not found');
  if (link.fileId !== fileId) throw new NotFoundException('Share link not found');
  await shareRepo.revokeShareLink(token);
}

export async function resolveShareLink(token: string): Promise<string> {
  const link = await shareRepo.findShareLinkByToken(token);

  if (!link) throw new HttpException(404, 'NOT_FOUND', 'Share link not found');
  if (link.revokedAt) throw new HttpException(410, 'SHARE_REVOKED', 'Share link has been revoked');
  if (new Date() > link.expiresAt) throw new HttpException(410, 'SHARE_EXPIRED', 'Share link has expired');

  const file = await storageRepo.findFileById(link.fileId);
  if (!file) throw new HttpException(404, 'NOT_FOUND', 'File not found');

  if (file.publicUrl) return file.publicUrl;

  const adapter = await getStorageAdapterForProvider(file.provider);
  return adapter.generatePresignedUrl(file.storagePath, config.storage.presignedUrlTtl);
}

export async function getFileShareLinks(fileId: string) {
  return shareRepo.findShareLinksByFileId(fileId);
}
