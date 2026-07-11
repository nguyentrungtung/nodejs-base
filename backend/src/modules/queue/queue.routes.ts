import { Router } from 'express';
import { authMiddleware } from '@common/middleware/auth.middleware';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import * as controller from './queue.controller';

// ── Queue Dashboard routes: /api/v1/admin/queues ──────────────────────────────

export const queueRouter = Router();

queueRouter.get('/', authMiddleware, requirePermission('queue.read'), controller.getOverview);
queueRouter.get('/:queueName', authMiddleware, requirePermission('queue.read'), controller.getQueueStats);
queueRouter.get('/:queueName/jobs', authMiddleware, requirePermission('queue.read'), controller.validateListJobs, controller.listJobs);
queueRouter.get('/:queueName/jobs/:jobId', authMiddleware, requirePermission('queue.read'), controller.getJob);
queueRouter.post('/:queueName/jobs/:jobId/retry', authMiddleware, requirePermission('queue.manage'), controller.retryJob);
queueRouter.delete('/:queueName/jobs/:jobId', authMiddleware, requirePermission('queue.manage'), controller.removeJob);
queueRouter.delete('/:queueName', authMiddleware, requirePermission('queue.manage'), controller.drainQueue);

// ── Handler Registry route: /api/v1/admin/queue-handlers ─────────────────────

export const handlerRouter = Router();

handlerRouter.get('/', authMiddleware, requirePermission('queue.read'), controller.listHandlers);

// ── Scheduled Jobs routes: /api/v1/admin/scheduled-jobs ──────────────────────

export const scheduledJobRouter = Router();

scheduledJobRouter.get('/', authMiddleware, requirePermission('queue.read'), controller.listScheduledJobs);
scheduledJobRouter.post('/', authMiddleware, requirePermission('queue.manage'), controller.validateCreateScheduledJob, controller.createScheduledJob);
scheduledJobRouter.get('/:id', authMiddleware, requirePermission('queue.read'), controller.getScheduledJob);
scheduledJobRouter.patch('/:id', authMiddleware, requirePermission('queue.manage'), controller.validateUpdateScheduledJob, controller.updateScheduledJob);
scheduledJobRouter.delete('/:id', authMiddleware, requirePermission('queue.manage'), controller.deleteScheduledJob);
scheduledJobRouter.post('/:id/trigger', authMiddleware, requirePermission('queue.manage'), controller.triggerScheduledJob);
scheduledJobRouter.get('/:id/execution-logs', authMiddleware, requirePermission('queue.read'), controller.validateListExecutionLogs, controller.listExecutionLogs);

// ── Reports routes: /api/v1/admin/reports ─────────────────────────────────────

export const reportRouter = Router();

reportRouter.get('/', authMiddleware, requirePermission('queue.read'), controller.listReports);
reportRouter.get('/:id', authMiddleware, requirePermission('queue.read'), controller.getReport);
