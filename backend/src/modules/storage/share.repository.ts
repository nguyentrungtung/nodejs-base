import { prisma } from '@common/db/prisma';

export interface ShareLinkRecord {
  id: string;
  fileId: string;
  token: string;
  expiresAt: Date;
  createdBy: string;
  revokedAt: Date | null;
  createdAt: Date;
}

export async function createShareLink(data: {
  fileId: string;
  token: string;
  expiresAt: Date;
  createdBy: string;
}): Promise<ShareLinkRecord> {
  return prisma.fileShareLink.create({ data });
}

export async function findShareLinkByToken(token: string): Promise<ShareLinkRecord | null> {
  return prisma.fileShareLink.findFirst({ where: { token } });
}

export async function revokeShareLink(token: string): Promise<void> {
  await prisma.fileShareLink.updateMany({
    where: { token, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function findShareLinksByFileId(fileId: string): Promise<ShareLinkRecord[]> {
  return prisma.fileShareLink.findMany({ where: { fileId }, orderBy: { createdAt: 'desc' } });
}

export async function revokeAllByFileId(fileId: string): Promise<void> {
  await prisma.fileShareLink.updateMany({
    where: { fileId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
