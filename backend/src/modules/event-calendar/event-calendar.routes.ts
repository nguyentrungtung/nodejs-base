import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { validate } from '@common/middleware/validate.middleware';
import {
  createEventSchema,
  monthQuerySchema,
  updateEventSchema,
  updateNotificationSettingSchema,
} from './event-calendar.schema';
import * as controller from './event-calendar.controller';

export const eventCalendarRouter = Router();

// ── Static routes BEFORE parameterized /:id routes ───────────────────────────

// GET  /notifications              → event.notification.view
eventCalendarRouter.get(
  '/notifications',
  authMiddleware,
  requirePermission('event.notification.view'),
  controller.listNotifications,
);

// PATCH /notifications/:id/dismiss → event.notification.dismiss
eventCalendarRouter.patch(
  '/notifications/:id/dismiss',
  authMiddleware,
  requirePermission('event.notification.dismiss'),
  controller.dismissNotification,
);

// GET  /notification-settings      → event.notification_settings.manage
eventCalendarRouter.get(
  '/notification-settings',
  authMiddleware,
  requirePermission('event.notification_settings.manage'),
  controller.getNotificationSettings,
);

// PUT  /notification-settings      → event.notification_settings.manage
eventCalendarRouter.put(
  '/notification-settings',
  authMiddleware,
  requirePermission('event.notification_settings.manage'),
  validate(updateNotificationSettingSchema, 'body'),
  controller.updateNotificationSettings,
);

// ── Event CRUD ────────────────────────────────────────────────────────────────

// GET  /                           → event.view.me
eventCalendarRouter.get(
  '/',
  authMiddleware,
  requirePermission('event.view.me'),
  validate(monthQuerySchema, 'query'),
  controller.listEvents,
);

// POST /                           → event.create
eventCalendarRouter.post(
  '/',
  authMiddleware,
  requirePermission('event.create'),
  validate(createEventSchema, 'body'),
  controller.createEvent,
);

// GET  /:id                        → event.view.me
eventCalendarRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('event.view.me'),
  controller.getEvent,
);

// PATCH /:id                       → event.update.me
eventCalendarRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('event.update.me'),
  validate(updateEventSchema, 'body'),
  controller.updateEvent,
);

// DELETE /:id                      → event.delete.me
eventCalendarRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('event.delete.me'),
  controller.deleteEvent,
);
