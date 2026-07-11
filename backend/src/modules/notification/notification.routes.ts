import { Router } from 'express';
import * as notifController from './notification.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';

export const notificationRouter = Router();

/**
 * @swagger
 * /api/v1/notifications:
 *   get:
 *     summary: List notifications for the current user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Paginated list of notifications
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
notificationRouter.get('/unread-count', authMiddleware, notifController.getUnreadCount);

notificationRouter.get('/stream', authMiddleware, notifController.streamNotifications);

notificationRouter.get(
  '/',
  authMiddleware,
  requirePermission('notification.view'),
  notifController.listNotifications
);

/**
 * @swagger
 * /api/v1/notifications/{id}/read:
 *   patch:
 *     summary: Mark a notification as read
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification UUID
 *     responses:
 *       200:
 *         description: Notification marked as read
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Notification not found
 */
notificationRouter.patch('/:id/read', authMiddleware, notifController.markAsRead);

/**
 * @swagger
 * /api/v1/notifications/read-all:
 *   post:
 *     summary: Mark all notifications as read for current user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All notifications marked as read
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 */
notificationRouter.post('/read-all', authMiddleware, notifController.markAllAsRead);

notificationRouter.get('/preferences', authMiddleware, notifController.listPreferences);
notificationRouter.put('/preferences', authMiddleware, notifController.updatePreferences);

notificationRouter.post(
  '/broadcast',
  authMiddleware,
  requirePermission('notification.manage'),
  notifController.createBroadcast,
);
notificationRouter.get(
  '/broadcast/:id',
  authMiddleware,
  requirePermission('notification.manage'),
  notifController.getBroadcastStatus,
);
