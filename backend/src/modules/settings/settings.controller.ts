import { Request, Response, NextFunction } from 'express';
import * as settingsService from './settings.service';
import { success } from '@common/utils/response.util';
import { testEmailConnectionSchema, testStorageConnectionSchema } from './settings.schema';

export async function getPublicSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const settings = await settingsService.getPublicSettings();
    res.json(success(settings));
  } catch (e) {
    next(e);
  }
}

export async function listSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const group = req.query['group'] as string | undefined;
    const settings = await settingsService.listSettings(group);
    res.json(success(settings));
  } catch (e) {
    next(e);
  }
}

export async function updateSetting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const setting = await settingsService.updateSetting(req.params['key'] as string, req.body, req.user?.sub);
    res.json(success(setting));
  } catch (e) {
    next(e);
  }
}

export async function testEmailConnection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = testEmailConnectionSchema.parse(req.body);
    const result = await settingsService.testSmtpConnection(dto);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function testStorageConnection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = testStorageConnectionSchema.parse(req.body);
    const result = await settingsService.testStorageConnection(dto);
    res.json(success(result));
  } catch (e) {
    next(e);
  }
}

export async function getSecuritySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const settings = await settingsService.listSettings('security');
    res.json(success(settings));
  } catch (e) {
    next(e);
  }
}

export async function updateSecuritySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const updates = req.body as Record<string, unknown>;
    const results = await settingsService.updateSecuritySettings(updates, req.user?.sub);
    res.json(success(results));
  } catch (e) {
    next(e);
  }
}
