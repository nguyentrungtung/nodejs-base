import { prisma } from '@common/db/prisma';
import { UnprocessableException } from '@common/exception';
import { FolderNode, FolderAncestor, CreateFolderDto, UpdateFolderDto } from './folder.types';

const MAX_FOLDER_DEPTH = 50;

function mapFolder(f: {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: Date;
  _count: { files: number; children: number };
}, depth: number): FolderNode {
  return {
    id: f.id,
    name: f.name,
    parentId: f.parentId,
    fileCount: f._count.files,
    hasChildren: f._count.children > 0,
    depth,
    createdAt: f.createdAt,
  };
}

export async function findFolders(parentId: string | null): Promise<FolderNode[]> {
  const depth = parentId === null ? 0 : await getFolderDepth(parentId) + 1;
  const folders = await prisma.folder.findMany({
    where: { parentId, deletedAt: null },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
    orderBy: { name: 'asc' },
  });
  return folders.map((f) => mapFolder(f, depth));
}

export async function findFolderById(id: string): Promise<FolderNode | null> {
  const folder = await prisma.folder.findFirst({
    where: { id, deletedAt: null },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
  });
  if (!folder) return null;
  const depth = await getFolderDepth(id);
  return mapFolder(folder, depth);
}

export async function findFolderByNameAndParent(
  name: string,
  parentId: string | null
): Promise<FolderNode | null> {
  const folder = await prisma.folder.findFirst({
    where: { name, parentId, deletedAt: null },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
  });
  if (!folder) return null;
  const depth = await getFolderDepth(folder.id);
  return mapFolder(folder, depth);
}

export async function getFolderDepth(id: string): Promise<number> {
  let depth = 0;
  let lookupId: string = id;
  for (;;) {
    if (depth > MAX_FOLDER_DEPTH) {
      throw new UnprocessableException('FOLDER_DEPTH_EXCEEDED', `Folder hierarchy exceeds maximum depth of ${MAX_FOLDER_DEPTH}`);
    }
    const row: { parentId: string | null } | null = await prisma.folder.findFirst({
      where: { id: lookupId, deletedAt: null },
      select: { parentId: true },
    });
    if (!row || row.parentId === null) break;
    lookupId = row.parentId;
    depth++;
  }
  return depth;
}

export async function getAncestors(id: string): Promise<FolderAncestor[]> {
  const chain: FolderAncestor[] = [];
  let lookupId: string = id;
  for (;;) {
    const row: { id: string; name: string; parentId: string | null } | null =
      await prisma.folder.findFirst({
        where: { id: lookupId, deletedAt: null },
        select: { id: true, name: true, parentId: true },
      });
    if (!row) break;
    chain.push({ id: row.id, name: row.name });
    if (row.parentId === null) break;
    lookupId = row.parentId;
  }
  chain.reverse();
  return chain;
}

export async function createFolder(dto: CreateFolderDto): Promise<FolderNode> {
  const folder = await prisma.folder.create({
    data: { name: dto.name, parentId: dto.parentId ?? null },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
  });
  const depth = await getFolderDepth(folder.id);
  return mapFolder(folder, depth);
}

export async function updateFolder(id: string, dto: UpdateFolderDto): Promise<FolderNode> {
  const folder = await prisma.folder.update({
    where: { id },
    data: { name: dto.name },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
  });
  const depth = await getFolderDepth(folder.id);
  return mapFolder(folder, depth);
}

export async function getAllDescendantIds(id: string): Promise<string[]> {
  const descendants: string[] = [];
  const queue: string[] = [id];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = await prisma.folder.findMany({
      where: { parentId: current, deletedAt: null },
      select: { id: true },
    });
    for (const child of children) {
      descendants.push(child.id);
      queue.push(child.id);
    }
  }
  return descendants;
}

export async function moveFolderInDb(id: string, targetParentId: string | null): Promise<FolderNode> {
  const folder = await prisma.folder.update({
    where: { id },
    data: { parentId: targetParentId },
    include: {
      _count: {
        select: {
          files: { where: { deletedAt: null } },
          children: { where: { deletedAt: null } },
        },
      },
    },
  });
  const depth = await getFolderDepth(folder.id);
  return mapFolder(folder, depth);
}

export async function cascadeDeleteFolder(id: string): Promise<void> {
  // BFS to collect all descendant folder IDs
  const allIds: string[] = [id];
  const queue: string[] = [id];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = await prisma.folder.findMany({
      where: { parentId: current, deletedAt: null },
      select: { id: true },
    });
    for (const child of children) {
      allIds.push(child.id);
      queue.push(child.id);
    }
  }

  // Move all files in any of these folders to root
  await prisma.file.updateMany({
    where: { folderId: { in: allIds }, deletedAt: null },
    data: { folderId: null },
  });

  // Soft-delete all collected folders (including the root being deleted)
  await prisma.folder.updateMany({
    where: { id: { in: allIds }, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}
