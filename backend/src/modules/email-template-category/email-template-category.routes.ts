import { Router } from 'express';
import * as categoryController from './email-template-category.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';

export const emailTemplateCategoryRouter = Router();

emailTemplateCategoryRouter.get(
  '/',
  authMiddleware,
  requirePermission('email-template.read'),
  categoryController.list,
);

emailTemplateCategoryRouter.post(
  '/',
  authMiddleware,
  requirePermission('email-template.manage'),
  categoryController.create,
);

emailTemplateCategoryRouter.put(
  '/:id',
  authMiddleware,
  requirePermission('email-template.manage'),
  categoryController.update,
);

emailTemplateCategoryRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('email-template.manage'),
  categoryController.remove,
);
