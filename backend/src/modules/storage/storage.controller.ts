import { Request, Response, NextFunction } from 'express';
import * as storageService from './storage.service';
import * as shareService from './share.service';
import { success } from '@common/utils/response.util';

export async function listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10));
    const size = Math.min(100, Math.max(1, parseInt(String(req.query['size'] ?? '20'), 10)));
    const search = req.query['search'] ? String(req.query['search']) : undefined;
    const category = req.query['category'] ? String(req.query['category']) : undefined;
    const cursor = req.query['cursor'] ? String(req.query['cursor']) : undefined;
    const folderIdParam = req.query['folderId'];
    const folderId =
      folderIdParam === 'null' ? null
      : folderIdParam !== undefined ? String(folderIdParam)
      : undefined;

    const result = await storageService.listFiles({ page, size, search, category, folderId, cursor });
    res.json(
      success(result.data, {
        page,
        size,
        total: result.total,
        totalPages: Math.ceil(result.total / size),
        nextCursor: result.nextCursor,
      })
    );
  } catch (e) {
    next(e);
  }
}

export async function getStorageStats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stats = await storageService.getStorageStats();
    res.json(success(stats));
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
    const result = await storageService.uploadFile(file, req.user!.sub!, folderId);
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

export async function bulkDeleteFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { ids } = req.body as { ids: string[] };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
      return;
    }
    const result = await storageService.bulkDeleteFiles(ids);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function bulkMoveFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { ids, folderId } = req.body as { ids: string[]; folderId: string | null };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
      return;
    }
    const result = await storageService.bulkMoveFiles(ids, folderId ?? null);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function getPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ttl = req.query['ttl'] ? Math.min(86400, Math.max(60, parseInt(String(req.query['ttl']), 10))) : 3600;
    const result = await storageService.getPresignedUrl(req.params.id!, ttl);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function createShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { expiryDays } = req.body as { expiryDays?: number };
    const result = await shareService.createShareLink(req.params.id!, req.user!.sub!, expiryDays);
    res.status(201).json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function revokeShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await shareService.revokeShareLink(req.params.id!, req.params.token!);
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}

export async function resolveShareLink(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const redirectUrl = await shareService.resolveShareLink(req.params.token!);
    res.redirect(302, redirectUrl);
  } catch (e) {
    next(e);
  }
}

export async function getUploadConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await storageService.getUploadConfig();
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function initiatePresignedUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { originalName, mimeType, sizeBytes, folderId } = req.body as {
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      folderId?: string | null;
    };
    const result = await storageService.initiatePresignedUpload({
      originalName,
      mimeType,
      sizeBytes,
      uploadedBy: req.user!.sub!,
      folderId,
    });
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function confirmPresignedUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { key, originalName, mimeType, sizeBytes, folderId, provider, publicUrl } = req.body as {
      key: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      folderId?: string | null;
      provider: string;
      publicUrl: string | null;
    };
    const result = await storageService.confirmPresignedUpload({
      key,
      originalName,
      mimeType,
      sizeBytes,
      uploadedBy: req.user!.sub!,
      folderId,
      provider,
      publicUrl: publicUrl ?? null,
    });
    res.status(201).json(success(result));
  } catch (e) {
    next(e);
  }
}
