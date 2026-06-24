import { Request, Response, NextFunction } from 'express';
import * as storageService from './storage.service';
import { success } from '@common/utils/response.util';

export async function listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10));
    const size = Math.min(100, Math.max(1, parseInt(String(req.query['size'] ?? '20'), 10)));
    const search = req.query['search'] ? String(req.query['search']) : undefined;
    const category = req.query['category'] ? String(req.query['category']) : undefined;
    const folderIdParam = req.query['folderId'];
    const folderId =
      folderIdParam === 'null' ? null
      : folderIdParam !== undefined ? String(folderIdParam)
      : undefined;

    const result = await storageService.listFiles({ page, size, search, category, folderId });
    res.json(
      success(result.data, {
        page,
        size,
        total: result.total,
        totalPages: Math.ceil(result.total / size),
      })
    );
  } catch (e) {
    next(e);
  }
}

export async function uploadFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ success: false, message: 'No file provided' });
      return;
    }
    const folderId = req.body?.folderId ?? null;
    const result = await storageService.uploadFile(file, req.user!.sub, folderId);
    res.status(201).json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function getFileMeta(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const file = await storageService.getFileMeta(req.params.id!);
    res.json(success(file));
  } catch (e) {
    next(e);
  }
}

export async function updateFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { originalName, folderId } = req.body as {
      originalName?: string;
      folderId?: string | null;
    };
    const file = await storageService.updateFileMeta(req.params.id!, { originalName, folderId });
    res.json(success(file));
  } catch (e) {
    next(e);
  }
}

export async function deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await storageService.deleteFile(req.params.id!);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}
