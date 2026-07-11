import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { webhookController } from './webhook.controller';
import { eventCatalogService } from './event-catalog.service';
import { eventBus } from '@common/events';
import { success } from '@common/utils/response.util';

// ── Outbound webhook endpoints: /api/v1/webhooks ──────────────────────────────

export const webhookRouter = Router();

webhookRouter.get(
  '/',
  authMiddleware,
  requirePermission('webhook.view'),
  webhookController.list,
);

webhookRouter.post(
  '/',
  authMiddleware,
  requirePermission('webhook.create'),
  webhookController.create,
);

webhookRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('webhook.view'),
  webhookController.getById,
);

webhookRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('webhook.update'),
  webhookController.update,
);

webhookRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('webhook.delete'),
  webhookController.remove,
);

// Delivery log
webhookRouter.get(
  '/:id/deliveries',
  authMiddleware,
  requirePermission('webhook.view'),
  webhookController.listDeliveries,
);

webhookRouter.post(
  '/:id/deliveries/:deliveryId/resend',
  authMiddleware,
  requirePermission('webhook.resend'),
  webhookController.resendDelivery,
);

// Dev-only trigger endpoint for local testing (G2 fix)
if (process.env['NODE_ENV'] !== 'production') {
  webhookRouter.post('/dev/trigger', authMiddleware, requirePermission('webhook.create'), async (req, res, next) => {
    try {
      const { eventType, data } = req.body as { eventType: string; data: Record<string, unknown> };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      eventBus.emit(eventType as any, data);
      res.json(success({ triggered: true, eventType }));
    } catch (e) {
      next(e);
    }
  });
}

// ── Event catalog: /api/v1/webhook-events ────────────────────────────────────

export const webhookEventsRouter = Router();

webhookEventsRouter.get(
  '/',
  authMiddleware,
  requirePermission('webhook.view'),
  async (_req, res, next) => {
    try {
      const events = await eventCatalogService.listEvents();
      res.json(success(events));
    } catch (e) {
      next(e);
    }
  },
);
