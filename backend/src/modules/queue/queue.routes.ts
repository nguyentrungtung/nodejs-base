import { Router } from 'express';
import { requirePermission } from '@common/middleware/require-permission.middleware';
import * as controller from './queue.controller';

// ── Queue Dashboard routes: /api/v1/admin/queues ──────────────────────────────

export const queueRouter = Router();

queueRouter.get('/', requirePermission('queue.read'), controller.getOverview);
queueRouter.get('/:queueName', requirePermission('queue.read'), controller.getQueueStats);
queueRouter.get('/:queueName/jobs', requirePermission('queue.read'), controller.validateListJobs, controller.listJobs);
queueRouter.get('/:queueName/jobs/:jobId', requirePermission('queue.read'), controller.getJob);
queueRouter.post('/:queueName/jobs/:jobId/retry', requirePermission('queue.manage'), controller.retryJob);
queueRouter.delete('/:queueName/jobs/:jobId', requirePermission('queue.manage'), controller.removeJob);
queueRouter.delete('/:queueName', requirePermission('queue.manage'), controller.drainQueue);

// ── Scheduled Jobs routes: /api/v1/admin/scheduled-jobs ──────────────────────

export const scheduledJobRouter = Router();

scheduledJobRouter.get('/', requirePermission('queue.read'), controller.listScheduledJobs);
scheduledJobRouter.get('/:id', requirePermission('queue.read'), controller.getScheduledJob);
scheduledJobRouter.patch('/:id', requirePermission('queue.manage'), controller.validateUpdateScheduledJob, controller.updateScheduledJob);
scheduledJobRouter.post('/:id/trigger', requirePermission('queue.manage'), controller.triggerScheduledJob);

// ── Reports routes: /api/v1/admin/reports ─────────────────────────────────────

export const reportRouter = Router();

reportRouter.get('/', requirePermission('queue.read'), controller.listReports);
reportRouter.get('/:id', requirePermission('queue.read'), controller.getReport);
