import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { integrationController } from './integration.controller';

// ── Integration marketplace: /api/v1/integrations ────────────────────────────

export const integrationRouter = Router();

integrationRouter.get(
  '/',
  authMiddleware,
  requirePermission('integration.view'),
  integrationController.list,
);

integrationRouter.post(
  '/',
  authMiddleware,
  requirePermission('integration.connect'),
  integrationController.connect,
);

integrationRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('integration.view'),
  integrationController.getById,
);

integrationRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('integration.connect'),
  integrationController.update,
);

integrationRouter.post(
  '/:id/disconnect',
  authMiddleware,
  requirePermission('integration.disconnect'),
  integrationController.disconnect,
);

integrationRouter.post(
  '/:id/test',
  authMiddleware,
  requirePermission('integration.view'),
  integrationController.testConnection,
);
