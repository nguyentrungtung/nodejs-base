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
 * /api/v1/files/bulk-delete:
 *   post:
 *     summary: Delete multiple files at once
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ids]
 *             properties:
 *               ids:
 *                 type: array
 *                 items: { type: string }
 *     responses:
 *       200:
 *         description: Bulk delete result with count and any failed IDs
 */
storageRouter.post(
  '/bulk-delete',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.bulkDeleteFiles
);

/**
 * @swagger
 * /api/v1/files/bulk-move:
 *   post:
 *     summary: Move multiple files to a folder (or root)
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ids]
 *             properties:
 *               ids:
 *                 type: array
 *                 items: { type: string }
 *               folderId:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Number of files moved
 */
storageRouter.post(
  '/bulk-move',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.bulkMoveFiles
);

/**
 * @swagger
 * /api/v1/files/stats:
 *   get:
 *     summary: Get storage usage statistics (admin)
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 */
storageRouter.get(
  '/stats',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.getStorageStats
);

/**
 * @swagger
 * /api/v1/files/upload-config:
 *   get:
 *     summary: Get upload method for the active storage provider (multipart vs presigned)
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{method: 'multipart'|'presigned', provider: string}"
 */
storageRouter.get(
  '/upload-config',
  authMiddleware,
  storageController.getUploadConfig
);

/**
 * @swagger
 * /api/v1/files/presign-upload:
 *   post:
 *     summary: "Phase 1 — Get a presigned PUT URL for direct client-to-S3/GCS upload"
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [originalName, mimeType, sizeBytes]
 *             properties:
 *               originalName: { type: string }
 *               mimeType: { type: string }
 *               sizeBytes: { type: integer }
 *               folderId: { type: string, nullable: true }
 *     responses:
 *       200:
 *         description: "{uploadUrl, key, publicUrl, provider, expiresAt}"
 */
storageRouter.post(
  '/presign-upload',
  authMiddleware,
  requirePermission('storage.upload'),
  storageController.initiatePresignedUpload
);

/**
 * @swagger
 * /api/v1/files/confirm-upload:
 *   post:
 *     summary: "Phase 2 — After direct upload, register the file record in the database"
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [key, originalName, mimeType, sizeBytes, provider]
 *             properties:
 *               key: { type: string }
 *               originalName: { type: string }
 *               mimeType: { type: string }
 *               sizeBytes: { type: integer }
 *               provider: { type: string }
 *               publicUrl: { type: string, nullable: true }
 *               folderId: { type: string, nullable: true }
 *     responses:
 *       201:
 *         description: FileMeta record
 */
storageRouter.post(
  '/confirm-upload',
  authMiddleware,
  requirePermission('storage.upload'),
  storageController.confirmPresignedUpload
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

/**
 * @swagger
 * /api/v1/files/{id}/url:
 *   get:
 *     summary: Get a presigned/direct URL for a file (supports private S3 buckets)
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: ttl
 *         schema: { type: integer, default: 3600, minimum: 60, maximum: 86400 }
 *         description: URL expiry in seconds (min 60, max 86400)
 *     responses:
 *       200:
 *         description: Presigned URL and expiry timestamp
 */
storageRouter.get(
  '/:id/url',
  authMiddleware,
  requirePermission('storage.view'),
  storageController.getPresignedUrl
);

/**
 * @swagger
 * /api/v1/files/{id}/share:
 *   post:
 *     summary: Create a public share link for a file
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 */
storageRouter.post(
  '/:id/share',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.createShareLink
);

/**
 * @swagger
 * /api/v1/files/{id}/share/{token}:
 *   delete:
 *     summary: Revoke a public share link
 *     tags: [Storage]
 *     security:
 *       - bearerAuth: []
 */
storageRouter.delete(
  '/:id/share/:token',
  authMiddleware,
  requirePermission('storage.manage'),
  storageController.revokeShareLink
);
