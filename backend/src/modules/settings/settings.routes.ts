import { Router } from 'express';
import * as settingsController from './settings.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { validate } from '@common/middleware/validate.middleware';
import { publicRateLimit } from '@common/middleware/rate-limit.middleware';
import { updateSettingSchema, testEmailConnectionSchema, testStorageConnectionSchema } from './settings.schema';

export const settingsRouter = Router();

/**
 * @swagger
 * /api/v1/settings/public:
 *   get:
 *     summary: Get public settings (no auth required)
 *     tags: [Settings]
 *     responses:
 *       200:
 *         description: Public settings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 */
settingsRouter.get('/public', publicRateLimit, settingsController.getPublicSettings);

settingsRouter.post(
  '/email/test',
  authMiddleware,
  requirePermission('settings.manage'),
  validate(testEmailConnectionSchema),
  settingsController.testEmailConnection
);

settingsRouter.post(
  '/storage/test',
  authMiddleware,
  requirePermission('settings.manage'),
  validate(testStorageConnectionSchema),
  settingsController.testStorageConnection
);

/**
 * @swagger
 * /api/v1/settings:
 *   get:
 *     summary: List all settings (admin)
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: group
 *         schema:
 *           type: string
 *         description: Filter by settings group
 *     responses:
 *       200:
 *         description: List of settings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
settingsRouter.get('/', authMiddleware, requirePermission('settings.view'), settingsController.listSettings);

/**
 * @openapi
 * /api/v1/settings/security:
 *   get:
 *     tags: [Settings]
 *     summary: Get all security settings (admin)
 *     security:
 *       - bearerAuth: []
 */
settingsRouter.get('/security', authMiddleware, requirePermission('settings.view'), settingsController.getSecuritySettings);

/**
 * @openapi
 * /api/v1/settings/security:
 *   patch:
 *     tags: [Settings]
 *     summary: Batch-update security settings (admin)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *             description: Map of security setting keys to new values
 */
settingsRouter.patch(
  '/security',
  authMiddleware,
  requirePermission('settings.manage'),
  settingsController.updateSecuritySettings
);

/**
 * @swagger
 * /api/v1/settings/{key}:
 *   patch:
 *     summary: Update a setting value (admin)
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: key
 *         required: true
 *         schema:
 *           type: string
 *         description: Setting key (e.g. app.name)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [value]
 *             properties:
 *               value:
 *                 description: New setting value (any type)
 *     responses:
 *       200:
 *         description: Setting updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Setting not found
 */
settingsRouter.patch(
  '/:key',
  authMiddleware,
  requirePermission('settings.manage'),
  validate(updateSettingSchema),
  settingsController.updateSetting
);
