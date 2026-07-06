import { Request, Response, NextFunction } from 'express';
import * as folderService from './folder.service';
import { success } from '@common/utils/response.util';

export async function listFolders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parentIdParam = req.query['parentId'];
    const parentId: string | null =
      parentIdParam === 'null' || parentIdParam === undefined
        ? null
        : String(parentIdParam);

    const folders = await folderService.listFolders(parentId);
    res.json(success(folders));
  } catch (e) {
    next(e);
  }
}

export async function createFolder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, parentId } = req.body as { name: string; parentId?: string | null };
    const folder = await folderService.createFolder({ name, parentId });
    res.status(201).json(success(folder));
  } catch (e) {
    next(e);
  }
}

export async function updateFolder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name } = req.body as { name: string };
    const folder = await folderService.updateFolder(req.params.id!, { name });
    res.json(success(folder));
  } catch (e) {
    next(e);
  }
}

export async function deleteFolder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await folderService.deleteFolder(req.params.id!);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}

export async function getFolderAncestors(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ancestors = await folderService.getAncestors(req.params.id!);
    res.json(success(ancestors));
  } catch (e) {
    next(e);
  }
}

export async function moveFolder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { targetParentId } = req.body as { targetParentId: string | null };
    const folder = await folderService.moveFolder(req.params.id!, { targetParentId });
    res.json(success(folder));
  } catch (e) {
    next(e);
  }
}
