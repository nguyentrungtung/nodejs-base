import { Router } from 'express';
import * as folderController from './folder.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { validate } from '@common/middleware/validate.middleware';
import { createFolderSchema, updateFolderSchema, moveFolderSchema } from './folder.schema';

export const folderRouter = Router();

/**
 * @swagger
 * /api/v1/folders:
 *   get:
 *     summary: List folders (optionally filtered by parentId)
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: parentId
 *         schema: { type: string }
 *         description: Parent folder ID (use 'null' for root folders)
 */
folderRouter.get(
  '/',
  authMiddleware,
  requirePermission('storage.list'),
  folderController.listFolders
);

/**
 * @swagger
 * /api/v1/folders:
 *   post:
 *     summary: Create a new folder
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               parentId:
 *                 type: string
 *                 nullable: true
 */
folderRouter.post(
  '/',
  authMiddleware,
  requirePermission('storage.manage'),
  validate(createFolderSchema),
  folderController.createFolder
);

/**
 * @swagger
 * /api/v1/folders/{id}/ancestors:
 *   get:
 *     summary: Get ancestor chain for breadcrumb (root → folder)
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 */
folderRouter.get(
  '/:id/ancestors',
  authMiddleware,
  requirePermission('storage.list'),
  folderController.getFolderAncestors
);

/**
 * @swagger
 * /api/v1/folders/{id}/move:
 *   patch:
 *     summary: Move a folder to a different parent (or root)
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 */
folderRouter.patch(
  '/:id/move',
  authMiddleware,
  requirePermission('storage.manage'),
  validate(moveFolderSchema),
  folderController.moveFolder
);

/**
 * @swagger
 * /api/v1/folders/{id}:
 *   patch:
 *     summary: Rename a folder
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 */
folderRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('storage.manage'),
  validate(updateFolderSchema),
  folderController.updateFolder
);

/**
 * @swagger
 * /api/v1/folders/{id}:
 *   delete:
 *     summary: Delete a folder (files are moved to root)
 *     tags: [Folders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: Folder deleted; files moved to root
 */
folderRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('storage.manage'),
  folderController.deleteFolder
);
