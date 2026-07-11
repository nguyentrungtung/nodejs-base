import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { channelController } from './channel.controller';

// ── Inbound channel management: /api/v1/webhook-channels ─────────────────────

export const channelRouter = Router();

channelRouter.get(
  '/',
  authMiddleware,
  requirePermission('webhook.channel.view'),
  channelController.list,
);

channelRouter.post(
  '/',
  authMiddleware,
  requirePermission('webhook.channel.create'),
  channelController.create,
);

channelRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('webhook.channel.view'),
  channelController.getById,
);

channelRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('webhook.channel.update'),
  channelController.update,
);

channelRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('webhook.channel.delete'),
  channelController.remove,
);

channelRouter.post(
  '/:id/rotate-secret',
  authMiddleware,
  requirePermission('webhook.channel.update'),
  channelController.rotateSecret,
);

channelRouter.get(
  '/:id/logs',
  authMiddleware,
  requirePermission('webhook.channel.view'),
  channelController.listLogs,
);
