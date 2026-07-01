import { Router } from 'express';
import * as emailTemplateController from './email-template.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';

export const emailTemplateRouter = Router();

emailTemplateRouter.get(
  '/',
  authMiddleware,
  requirePermission('email-template.read'),
  emailTemplateController.list,
);

emailTemplateRouter.post(
  '/',
  authMiddleware,
  requirePermission('email-template.create'),
  emailTemplateController.create,
);

emailTemplateRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('email-template.read'),
  emailTemplateController.getById,
);

emailTemplateRouter.put(
  '/:id',
  authMiddleware,
  requirePermission('email-template.update'),
  emailTemplateController.update,
);

emailTemplateRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('email-template.delete'),
  emailTemplateController.remove,
);

emailTemplateRouter.patch(
  '/:id/toggle-active',
  authMiddleware,
  requirePermission('email-template.update'),
  emailTemplateController.toggleActive,
);

emailTemplateRouter.post(
  '/:id/preview',
  authMiddleware,
  requirePermission('email-template.read'),
  emailTemplateController.preview,
);
