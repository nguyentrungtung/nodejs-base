import * as folderRepo from './folder.repository';
import { CreateFolderDto, UpdateFolderDto, MoveFolderDto } from './folder.types';
import { NotFoundException, ConflictException } from '@common/exception';
import { HttpException } from '@common/exception/http.exception';
import { config } from '@config/env.config';

export async function listFolders(parentId: string | null) {
  return folderRepo.findFolders(parentId);
}

export async function createFolder(dto: CreateFolderDto) {
  const parentId = dto.parentId ?? null;

  if (parentId !== null) {
    const parent = await folderRepo.findFolderById(parentId);
    if (!parent) throw new NotFoundException('Parent folder not found');

    const newDepth = parent.depth + 1;
    if (newDepth >= config.storage.folderMaxDepth) {
      throw new HttpException(
        400,
        'FOLDER_DEPTH_EXCEEDED',
        `Đã đạt giới hạn ${config.storage.folderMaxDepth} cấp thư mục`
      );
    }
  }

  const existing = await folderRepo.findFolderByNameAndParent(dto.name, parentId);
  if (existing) {
    throw new ConflictException(`Folder '${dto.name}' already exists in this location`);
  }

  return folderRepo.createFolder(dto);
}

export async function updateFolder(id: string, dto: UpdateFolderDto) {
  const folder = await folderRepo.findFolderById(id);
  if (!folder) throw new NotFoundException('Folder not found');

  const existing = await folderRepo.findFolderByNameAndParent(dto.name, folder.parentId);
  if (existing && existing.id !== id) {
    throw new ConflictException(`Folder '${dto.name}' already exists in this location`);
  }
  return folderRepo.updateFolder(id, dto);
}

export async function deleteFolder(id: string) {
  const folder = await folderRepo.findFolderById(id);
  if (!folder) throw new NotFoundException('Folder not found');
  await folderRepo.cascadeDeleteFolder(id);
}

export async function getAncestors(id: string) {
  return folderRepo.getAncestors(id);
}

export async function moveFolder(id: string, dto: MoveFolderDto) {
  const folder = await folderRepo.findFolderById(id);
  if (!folder) throw new NotFoundException('Folder not found');

  const { targetParentId } = dto;

  if (targetParentId !== null) {
    const targetParent = await folderRepo.findFolderById(targetParentId);
    if (!targetParent) throw new NotFoundException('Target parent folder not found');

    // Cycle detection: targetParentId must not be id itself or a descendant of id
    if (targetParentId === id) {
      throw new HttpException(400, 'FOLDER_CYCLE_DETECTED', 'Cannot move a folder into itself');
    }
    const descendants = await folderRepo.getAllDescendantIds(id);
    if (descendants.includes(targetParentId)) {
      throw new HttpException(400, 'FOLDER_CYCLE_DETECTED', 'Cannot move a folder into one of its own descendants');
    }

    // Depth enforcement: new depth of moved folder = targetParent.depth + 1
    const newDepth = targetParent.depth + 1;
    if (newDepth >= config.storage.folderMaxDepth) {
      throw new HttpException(
        400,
        'FOLDER_DEPTH_EXCEEDED',
        `Moving this folder would exceed the maximum depth of ${config.storage.folderMaxDepth}`
      );
    }
  }

  return folderRepo.moveFolderInDb(id, targetParentId);
}
