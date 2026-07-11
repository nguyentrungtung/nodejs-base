import { prisma } from '@common/db/prisma';
import { Prisma } from '@prisma/client';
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
  thumbnailPath?: string | null;
  thumbnailUrl?: string | null;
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
    thumbnailPath: f.thumbnailPath ?? null,
    thumbnailUrl: f.thumbnailUrl ?? null,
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
  thumbnailPath?: string;
  thumbnailUrl?: string;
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
  category?: string;
  folderId?: string | null;
  cursor?: string;
}): Promise<{ data: FileMeta[]; total: number; nextCursor: string | null }> {
  const { page, size, search, mimeType, category, folderId, cursor } = params;
  const where: Prisma.FileWhereInput = { deletedAt: null };

  if (search) {
    where!['originalName'] = { contains: search, mode: 'insensitive' };
  }

  // MIME category filter — push to DB to keep total/cursor accurate
  if (category === 'document') {
    // document = everything that is NOT image, video, or audio
    where!['AND'] = [
      { NOT: { mimeType: { startsWith: 'image/' } } },
      { NOT: { mimeType: { startsWith: 'video/' } } },
      { NOT: { mimeType: { startsWith: 'audio/' } } },
    ];
  } else if (mimeType) {
    where!['mimeType'] = { startsWith: mimeType };
  }

  if (folderId !== undefined) {
    where!['folderId'] = folderId;
  }

  const take = size + 1; // fetch one extra to determine if there is a next page

  const [data, total] = await Promise.all([
    prisma.file.findMany({
      where,
      // Prisma cursor pagination: positions the window AFTER the cursor item (skip=1)
      ...(cursor
        ? { cursor: { id: cursor }, skip: 1 }
        : { skip: (page - 1) * size }),
      take,
      orderBy: { createdAt: 'desc' },
      include: fileInclude,
    }),
    prisma.file.count({ where }),
  ]);

  let nextCursor: string | null = null;
  if (data.length > size) {
    data.pop(); // discard the lookahead item
    nextCursor = data[data.length - 1]?.id ?? null; // cursor = last item of current page
  }

  return { data: data.map(mapFile), total, nextCursor };
}

export async function getStorageStats(): Promise<{
  totalFiles: number;
  totalBytes: number;
  byProvider: { provider: string; count: number; bytes: number }[];
  byCategory: { category: string; count: number; bytes: number }[];
}> {
  const files = await prisma.file.findMany({
    where: { deletedAt: null },
    select: { provider: true, mimeType: true, sizeBytes: true },
  });

  const totalFiles = files.length;
  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  const providerMap = new Map<string, { count: number; bytes: number }>();
  const categoryMap = new Map<string, { count: number; bytes: number }>();

  for (const f of files) {
    const pd = providerMap.get(f.provider) ?? { count: 0, bytes: 0 };
    pd.count++;
    pd.bytes += f.sizeBytes;
    providerMap.set(f.provider, pd);

    const category = f.mimeType.startsWith('image/') ? 'image'
      : f.mimeType.startsWith('video/') ? 'video'
      : f.mimeType.startsWith('audio/') ? 'audio'
      : 'document';
    const cd = categoryMap.get(category) ?? { count: 0, bytes: 0 };
    cd.count++;
    cd.bytes += f.sizeBytes;
    categoryMap.set(category, cd);
  }

  return {
    totalFiles,
    totalBytes,
    byProvider: [...providerMap.entries()].map(([provider, d]) => ({ provider, ...d })),
    byCategory: [...categoryMap.entries()].map(([category, d]) => ({ category, ...d })),
  };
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

export async function findFilesByIds(ids: string[]): Promise<FileMeta[]> {
  const files = await prisma.file.findMany({
    where: { id: { in: ids }, deletedAt: null },
    include: fileInclude,
  });
  return files.map(mapFile);
}

export async function bulkSoftDeleteFiles(ids: string[]): Promise<void> {
  await prisma.file.updateMany({
    where: { id: { in: ids }, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

export async function bulkMoveFiles(ids: string[], folderId: string | null): Promise<number> {
  const result = await prisma.file.updateMany({
    where: { id: { in: ids }, deletedAt: null },
    data: { folderId },
  });
  return result.count;
}
