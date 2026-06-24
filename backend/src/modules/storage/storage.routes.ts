import { Router } from 'express';
import multer from 'multer';
import * as storageController from './storage.controller';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import { config } from '@config/env.config';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.storage.maxFileSizeMb * 1024 * 1024 },
});

export const storageRouter = Router();

/**
 * @swagger
 * /api/v1/files:
 *   get:
 *     summary: List files with pagination and filters
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: size
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Filter by file name (partial match)
 *       - in: query
 *         name: category
 *         schema: { type: string, enum: [all, image, document] }
 *       - in: query
 *         name: folderId
 *         schema: { type: string }
 *         description: Filter by folder (use 'null' for root files)
 *     responses:
 *       200:
 *         description: Paginated file list
 */
storageRouter.get(
  '/',
  authMiddleware,
  requirePermission('storage.list'),
  storageController.listFiles
);

/**
 * @swagger
 * /api/v1/files/upload:
 *   post:
 *     summary: Upload a file
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               folderId:
 *                 type: string
 *                 description: Optional folder ID to place the file in
 *     responses:
 *       201:
 *         description: File uploaded successfully
 *       422:
 *         description: File too large or unsupported MIME type
 */
storageRouter.post(
  '/upload',
  authMiddleware,
  requirePermission('storage.upload'),
  upload.single('file'),
  storageController.uploadFile
);

/**
 * @swagger
 * /api/v1/files/{id}:
 *   get:
 *     summary: Get file metadata by ID
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 */
storageRouter.get(
  '/:id',
  authMiddleware,
  requirePermission('storage.view'),
  storageController.getFileMeta
);

/**
 * @swagger
 * /api/v1/files/{id}:
 *   patch:
 *     summary: Rename a file or move it to a different folder
 *     tags: [Storage]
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
 *               originalName:
 *                 type: string
 *               folderId:
 *                 type: string
 *                 nullable: true
 */
storageRouter.patch(
  '/:id',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.updateFile
);

/**
 * @swagger
 * /api/v1/files/{id}:
 *   delete:
 *     summary: Delete a file
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204:
 *         description: File deleted
 */
storageRouter.delete(
  '/:id',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.deleteFile
);
