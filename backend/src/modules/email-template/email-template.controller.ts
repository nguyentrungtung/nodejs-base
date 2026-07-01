import { Request, Response, NextFunction } from 'express';
import * as emailTemplateService from './email-template.service';
import { success } from '@common/utils/response.util';
import { parsePaginationQuery } from '@common/utils/pagination.util';
import {
  createEmailTemplateSchema,
  updateEmailTemplateSchema,
  toggleActiveSchema,
  previewRequestSchema,
} from './email-template.schema';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const pagination = parsePaginationQuery(req);
    const query = {
      search: req.query['search'] as string | undefined,
      categoryId: req.query['categoryId'] as string | undefined,
      isActive: req.query['isActive'] === 'true' ? true : req.query['isActive'] === 'false' ? false : undefined,
      includeInactive: req.query['includeInactive'] === 'true',
      page: pagination.page,
      size: pagination.size,
    };
    const result = await emailTemplateService.listEmailTemplates(query);
    res.json(success(result.items, { page: result.page, size: result.size, total: result.total }));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createEmailTemplateSchema.parse(req.body);
    const actorId = req.user?.sub ?? 'system';
    const template = await emailTemplateService.createEmailTemplate(dto, actorId);
    res.status(201).json(success(template));
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const template = await emailTemplateService.getEmailTemplateById(req.params['id']!);
    res.json(success(template));
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = updateEmailTemplateSchema.parse(req.body);
    const actorId = req.user?.sub ?? 'system';
    const template = await emailTemplateService.updateEmailTemplate(req.params['id']!, dto, actorId);
    res.json(success(template));
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    await emailTemplateService.deleteEmailTemplate(req.params['id']!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function toggleActive(req: Request, res: Response, next: NextFunction) {
  try {
    const { isActive } = toggleActiveSchema.parse(req.body);
    const template = await emailTemplateService.toggleEmailTemplateActive(req.params['id']!, isActive);
    res.json(success(template));
  } catch (err) {
    next(err);
  }
}

export async function preview(req: Request, res: Response, next: NextFunction) {
  try {
    const { params } = previewRequestSchema.parse(req.body);
    const result = await emailTemplateService.previewEmailTemplate(req.params['id']!, params);
    res.json(success(result));
  } catch (err) {
    next(err);
  }
}
