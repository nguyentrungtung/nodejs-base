import * as folderRepo from './folder.repository';
import { CreateFolderDto, UpdateFolderDto } from './folder.types';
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
