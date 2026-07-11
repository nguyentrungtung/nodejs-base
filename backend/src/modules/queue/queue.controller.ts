import { Request, Response, NextFunction } from 'express';
import { success } from '@common/utils/response.util';
import { validate } from '@common/middleware/validate.middleware';
import type { JobState } from './queue.types';
import * as service from './queue.service';
import {
  listJobsQuerySchema,
  createScheduledJobSchema,
  updateScheduledJobSchema,
  scheduledJobIdParamSchema,
  listExecutionLogsQuerySchema,
} from './queue.schema';

export async function getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getOverview();
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function getQueueStats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getQueueStats(req.params['queueName']!);
    res.json(success(result));
  } catch (e) { next(e); }
}

export const validateListJobs = validate(listJobsQuerySchema, 'query');

export async function listJobs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { state, page, size } = req.query as { state: string; page: string; size: string };
    const result = await service.listJobs(
      req.params['queueName']!,
      state as JobState,
      parseInt(page ?? '1', 10),
      parseInt(size ?? '20', 10),
    );
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function getJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getJob(req.params['queueName']!, req.params['jobId']!);
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function retryJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.retryJob(req.params['queueName']!, req.params['jobId']!);
    res.json(success({ message: 'Job queued for retry' }));
  } catch (e) { next(e); }
}

export async function removeJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.removeJob(req.params['queueName']!, req.params['jobId']!);
    res.json(success({ message: 'Job removed' }));
  } catch (e) { next(e); }
}

export async function drainQueue(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.drainQueue(req.params['queueName']!);
    res.json(success({ message: 'Queue drained' }));
  } catch (e) { next(e); }
}

// ── Handler Registry ──────────────────────────────────────────────────────────

export async function listHandlers(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const handlers = service.listHandlers();
    res.json(success({ handlers }));
  } catch (e) { next(e); }
}

// ── Scheduled Jobs ────────────────────────────────────────────────────────────

export async function listScheduledJobs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.listScheduledJobs();
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function getScheduledJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getScheduledJob(req.params['id']!);
    res.json(success(result));
  } catch (e) { next(e); }
}

export const validateCreateScheduledJob = validate(createScheduledJobSchema);
export const validateUpdateScheduledJob = validate(updateScheduledJobSchema);

export async function createScheduledJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as Request & { userId?: string }).userId;
    const result = await service.createScheduledJob({ ...req.body, createdBy: userId });
    res.status(201).json(success(result));
  } catch (e) { next(e); }
}

export async function updateScheduledJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as Request & { userId?: string }).userId;
    const result = await service.updateScheduledJob(req.params['id']!, { ...req.body, updatedBy: userId });
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function deleteScheduledJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.deleteScheduledJob(req.params['id']!);
    res.json(success({ message: 'Scheduled job deleted' }));
  } catch (e) { next(e); }
}

export async function triggerScheduledJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as Request & { userId?: string }).userId;
    const result = await service.triggerScheduledJob(req.params['id']!, userId);
    res.json(success(result));
  } catch (e) { next(e); }
}

// ── Execution Logs ────────────────────────────────────────────────────────────

export const validateListExecutionLogs = validate(listExecutionLogsQuerySchema, 'query');

export async function listExecutionLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = parseInt(req.query['page'] as string ?? '1', 10);
    const size = parseInt(req.query['size'] as string ?? '20', 10);
    const result = await service.listExecutionLogs(req.params['id']!, page, size);
    res.json(success(result));
  } catch (e) { next(e); }
}

// ── Reports ───────────────────────────────────────────────────────────────────

export async function listReports(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = parseInt(req.query['page'] as string ?? '1', 10);
    const size = parseInt(req.query['size'] as string ?? '20', 10);
    const reportType = req.query['reportType'] as string | undefined;
    const result = await service.listReports(page, size, reportType);
    res.json(success(result));
  } catch (e) { next(e); }
}

export async function getReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getReport(req.params['id']!);
    res.json(success(result));
  } catch (e) { next(e); }
}
