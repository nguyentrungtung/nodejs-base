import { prisma } from '@common/db/prisma';
import { FileMeta } from './storage.types';

const fileInclude = {
  folder: { select: { name: true } },
} as const;

function mapFile(f: {
  id: string;
  originalName: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType: string;
  sizeBytes: number;
  provider: string;
  uploadedBy: string;
  folderId: string | null;
  createdAt: Date;
  folder?: { name: string } | null;
}): FileMeta {
  return {
    id: f.id,
    originalName: f.originalName,
    storagePath: f.storagePath,
    publicUrl: f.publicUrl,
    mimeType: f.mimeType,
    sizeBytes: f.sizeBytes,
    provider: f.provider,
    uploadedBy: f.uploadedBy,
    folderId: f.folderId,
    folderName: f.folder?.name ?? null,
    createdAt: f.createdAt,
  };
}

export async function createFileRecord(data: {
  originalName: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType: string;
  sizeBytes: number;
  provider: string;
  uploadedBy: string;
  folderId?: string | null;
}): Promise<FileMeta> {
  const file = await prisma.file.create({ data, include: fileInclude });
  return mapFile(file);
}

export async function findFileById(id: string): Promise<FileMeta | null> {
  const file = await prisma.file.findFirst({
    where: { id, deletedAt: null },
    include: fileInclude,
  });
  return file ? mapFile(file) : null;
}

export async function findFiles(params: {
  page: number;
  size: number;
  search?: string;
  mimeType?: string;
  folderId?: string | null;
}): Promise<{ data: FileMeta[]; total: number }> {
  const { page, size, search, mimeType, folderId } = params;
  const where: Record<string, unknown> = { deletedAt: null };

  if (search) {
    where['originalName'] = { contains: search, mode: 'insensitive' };
  }
  if (mimeType) {
    where['mimeType'] = { startsWith: mimeType };
  }
  if (folderId !== undefined) {
    where['folderId'] = folderId;
  }

  const [data, total] = await Promise.all([
    prisma.file.findMany({
      where,
      skip: (page - 1) * size,
      take: size,
      orderBy: { createdAt: 'desc' },
      include: fileInclude,
    }),
    prisma.file.count({ where }),
  ]);

  return { data: data.map(mapFile), total };
}

export async function updateFileMeta(
  id: string,
  data: { originalName?: string; folderId?: string | null }
): Promise<FileMeta> {
  const file = await prisma.file.update({
    where: { id },
    data,
    include: fileInclude,
  });
  return mapFile(file);
}

export async function softDeleteFile(id: string): Promise<void> {
  await prisma.file.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}
