import { Router } from 'express';
import * as userController from './user.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { validate } from '@common/middleware/validate.middleware';
import { updateProfileSchema, changePasswordSchema, updateStatusSchema, ExportQuerySchema, adminCreateUserSchema, adminUpdateUserSchema } from './user.schema';

export const userRouter = Router();

/**
 * @swagger
 * /api/v1/users/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 */
userRouter.get('/users/me', authMiddleware, userController.getMyProfile);

/**
 * @swagger
 * /api/v1/users/me:
 *   patch:
 *     summary: Update current user profile
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               displayName:
 *                 type: string
 *               locale:
 *                 type: string
 *               timezone:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profile updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 */
userRouter.patch('/users/me', authMiddleware, validate(updateProfileSchema), userController.updateProfile);

/**
 * @swagger
 * /api/v1/users/me/change-password:
 *   post:
 *     summary: Change current user password
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *     responses:
 *       200:
 *         description: Password changed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       422:
 *         description: Current password incorrect
 */
userRouter.post('/users/me/change-password', authMiddleware, validate(changePasswordSchema), userController.changePassword);

/**
 * @swagger
 * /api/v1/users/me/sessions:
 *   get:
 *     summary: Get current user active sessions
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active sessions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 */
userRouter.get('/users/me/sessions', authMiddleware, userController.getMySessions);

/**
 * @swagger
 * /api/v1/users/me/sessions/{id}:
 *   delete:
 *     summary: Revoke a specific session
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Session ID to revoke
 *     responses:
 *       200:
 *         description: Session revoked
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Session not found
 */
userRouter.delete('/users/me/sessions/:id', authMiddleware, userController.revokeSession);

/**
 * @swagger
 * /api/v1/users:
 *   get:
 *     summary: List all users (admin)
 *     tags: [User]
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
 *         description: Paginated list of users
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
userRouter.get('/users', authMiddleware, requirePermission('user.view.all'), userController.listUsers);

/**
 * @swagger
 * /api/v1/users/export:
 *   get:
 *     summary: Export user list to Excel (sync ≤1000 rows, async >1000 rows)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [active, suspended, banned] }
 *     responses:
 *       200:
 *         description: XLSX binary (sync mode)
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema: { type: string, format: binary }
 *       202:
 *         description: Job queued (async mode) — poll statusUrl
 *       422:
 *         description: Too many rows (>50000)
 */
userRouter.get(
  '/users/export',
  authMiddleware,
  requirePermission('user.export'),
  validate(ExportQuerySchema, 'query'),
  userController.exportUsers,
);

/**
 * @swagger
 * /api/v1/users/export/{jobId}/status:
 *   get:
 *     summary: Poll async export job status
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Job status (pending | completed | failed)
 *       404:
 *         description: Job not found
 */
userRouter.get(
  '/users/export/:jobId/status',
  authMiddleware,
  requirePermission('user.export'),
  userController.getExportStatus,
);

/**
 * @swagger
 * /api/v1/users/export/{jobId}/download:
 *   get:
 *     summary: Download completed async export
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: XLSX binary download
 *       404:
 *         description: Export not ready or not found
 */
userRouter.get(
  '/users/export/:jobId/download',
  authMiddleware,
  requirePermission('user.export'),
  userController.downloadExport,
);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   get:
 *     summary: Get user by ID (admin)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User UUID
 *     responses:
 *       200:
 *         description: User details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User not found
 */
userRouter.get('/users/:id', authMiddleware, requirePermission('user.view.all'), userController.getUserById);

/**
 * @swagger
 * /api/v1/users/{id}/status:
 *   patch:
 *     summary: Update user status (admin)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, suspended, banned]
 *     responses:
 *       200:
 *         description: Status updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User not found
 */
userRouter.patch('/users/:id/status', authMiddleware, requirePermission('user.update.all'), validate(updateStatusSchema), userController.updateUserStatus);

/**
 * @swagger
 * /api/v1/users:
 *   post:
 *     summary: Create a new user (admin)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               roleIds: { type: array, items: { type: string } }
 *     responses:
 *       201: { description: User created }
 *       409: { description: Email already in use }
 */
userRouter.post('/users', authMiddleware, requirePermission('user.create'), validate(adminCreateUserSchema), userController.adminCreateUser);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   patch:
 *     summary: Update a user (admin)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               displayName: { type: string }
 *               locale: { type: string }
 *               timezone: { type: string }
 *               roleIds: { type: array, items: { type: string } }
 *     responses:
 *       200: { description: User updated }
 *       404: { description: User not found }
 */
userRouter.patch('/users/:id', authMiddleware, requirePermission('user.update.all'), validate(adminUpdateUserSchema), userController.adminUpdateUser);

/**
 * @swagger
 * /api/v1/users/{id}:
 *   delete:
 *     summary: Delete a user (soft-delete, admin)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204: { description: User deleted }
 *       404: { description: User not found }
 */
userRouter.delete('/users/:id', authMiddleware, requirePermission('user.delete'), userController.adminDeleteUser);

// ─── 2FA Self-service ─────────────────────────────────────────────────────────

/**
 * @openapi
 * /api/v1/users/me/2fa/status:
 *   get:
 *     tags: [User]
 *     summary: Get current user's 2FA status
 *     security:
 *       - bearerAuth: []
 */
userRouter.get('/users/me/2fa/status', authMiddleware, userController.get2faStatus);

/**
 * @openapi
 * /api/v1/users/me/2fa/setup:
 *   post:
 *     tags: [User]
 *     summary: Begin 2FA setup — returns secret and QR code
 *     security:
 *       - bearerAuth: []
 */
userRouter.post('/users/me/2fa/setup', authMiddleware, userController.setup2fa);

/**
 * @openapi
 * /api/v1/users/me/2fa/confirm:
 *   post:
 *     tags: [User]
 *     summary: Confirm 2FA setup with TOTP code — enables 2FA and returns backup codes
 *     security:
 *       - bearerAuth: []
 */
userRouter.post('/users/me/2fa/confirm', authMiddleware, userController.confirm2fa);

/**
 * @openapi
 * /api/v1/users/me/2fa:
 *   delete:
 *     tags: [User]
 *     summary: Disable 2FA for current user (requires active TOTP code)
 *     security:
 *       - bearerAuth: []
 */
userRouter.delete('/users/me/2fa', authMiddleware, userController.disable2fa);

/**
 * @openapi
 * /api/v1/users/me/2fa/backup-codes/regenerate:
 *   post:
 *     tags: [User]
 *     summary: Regenerate backup codes (requires active TOTP code)
 *     security:
 *       - bearerAuth: []
 */
userRouter.post('/users/me/2fa/backup-codes/regenerate', authMiddleware, userController.regenerateBackupCodes);

// ─── Admin 2FA & unlock ───────────────────────────────────────────────────────

/**
 * @openapi
 * /api/v1/users/{id}/2fa:
 *   delete:
 *     tags: [User]
 *     summary: Admin force-disable 2FA for a user
 *     security:
 *       - bearerAuth: []
 */
userRouter.delete('/users/:id/2fa', authMiddleware, requirePermission('user.update.all'), userController.adminDisable2fa);

/**
 * @openapi
 * /api/v1/users/{id}/unlock:
 *   post:
 *     tags: [User]
 *     summary: Admin unlock a locked account
 *     security:
 *       - bearerAuth: []
 */
userRouter.post('/users/:id/unlock', authMiddleware, requirePermission('user.update.all'), userController.adminUnlockUser);
