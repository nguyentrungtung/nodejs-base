import { jobDispatcher, isValidHandlerKey, getRegisteredHandlerKeys } from '@common/queue';
import { NotFoundException } from '@common/exception/not-found.exception';
import { UnprocessableException } from '@common/exception/unprocessable.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import { QUEUES } from '@common/queue/queue-registry';
import { sanitizeStackTrace } from '@common/utils/sanitize-stack.util';
import type { JobState, QueueStats } from '@common/queue';
import type {
  QueueOverview,
  ScheduledJobRecord,
  CreateScheduledJobDto,
  UpdateScheduledJobDto,
  JobExecutionLogRecord,
} from './queue.types';

export { sanitizeStackTrace };

// ── Queue Overview ────────────────────────────────────────────────────────────

export async function getOverview(): Promise<QueueOverview> {
  const queueNames = Object.values(QUEUES);
  const stats = await Promise.all(queueNames.map((name) => jobDispatcher.getQueueStats(name)));
  return {
    queues: stats,
    totalFailed: stats.reduce((sum, q) => sum + q.failed, 0),
    totalWaiting: stats.reduce((sum, q) => sum + q.waiting, 0),
    totalActive: stats.reduce((sum, q) => sum + q.active, 0),
  };
}

export async function getQueueStats(queueName: string): Promise<QueueStats> {
  return jobDispatcher.getQueueStats(queueName);
}

// ── Jobs ──────────────────────────────────────────────────────────────────────

export async function listJobs(queueName: string, state: JobState, page: number, size: number) {
  return jobDispatcher.listJobs(queueName, state, page, size);
}

export async function getJob(queueName: string, jobId: string) {
  const job = await jobDispatcher.getJob(queueName, jobId);
  if (!job) {
    throw new NotFoundException('Job not found', { code: ErrorCode.JOB_NOT_FOUND });
  }
  return {
    ...job,
    stacktrace: job.stacktrace
      ? (Array.isArray(job.stacktrace)
          ? job.stacktrace.map((s: string) => sanitizeStackTrace(s))
          : sanitizeStackTrace(job.stacktrace as string))
      : null,
  };
}

export async function retryJob(queueName: string, jobId: string): Promise<void> {
  const job = await jobDispatcher.getJob(queueName, jobId);
  if (!job) {
    throw new NotFoundException('Job not found', { code: ErrorCode.JOB_NOT_FOUND });
  }
  if (job.state !== 'failed') {
    throw new UnprocessableException('Only failed jobs can be retried', {
      code: ErrorCode.JOB_NOT_RETRYABLE,
      state: job.state,
    });
  }
  await jobDispatcher.retryJob(queueName, jobId);
}

export async function removeJob(queueName: string, jobId: string): Promise<void> {
  const job = await jobDispatcher.getJob(queueName, jobId);
  if (!job) {
    throw new NotFoundException('Job not found', { code: ErrorCode.JOB_NOT_FOUND });
  }
  await jobDispatcher.removeJob(queueName, jobId);
}

export async function drainQueue(queueName: string): Promise<void> {
  await jobDispatcher.drainQueue(queueName);
}

// ── Handler Registry ──────────────────────────────────────────────────────────

export function listHandlers(): string[] {
  return getRegisteredHandlerKeys();
}

// ── Scheduled Jobs ────────────────────────────────────────────────────────────

export async function listScheduledJobs(): Promise<ScheduledJobRecord[]> {
  const { queueRepository } = await import('./queue.repository');
  return queueRepository.findAll();
}

export async function getScheduledJob(id: string): Promise<ScheduledJobRecord> {
  const { queueRepository } = await import('./queue.repository');
  const job = await queueRepository.findById(id);
  if (!job) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  return job;
}

export async function createScheduledJob(
  dto: CreateScheduledJobDto,
): Promise<ScheduledJobRecord> {
  if (!isValidHandlerKey(dto.jobName)) {
    throw new UnprocessableException(
      `Handler key "${dto.jobName}" is not registered. Valid keys: ${getRegisteredHandlerKeys().join(', ')}`,
      { code: ErrorCode.UNPROCESSABLE_ENTITY },
    );
  }
  const { queueRepository } = await import('./queue.repository');
  const job = await queueRepository.create(dto);

  // Register with BullMQ scheduler
  const { schedulerRegistry } = await import('../../jobs/scheduler-registry');
  await schedulerRegistry.addSchedule(job);

  return job;
}

export async function deleteScheduledJob(id: string): Promise<void> {
  const { queueRepository } = await import('./queue.repository');
  const job = await queueRepository.findById(id);
  if (!job) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  if (job.isSystem) {
    throw new UnprocessableException('System jobs cannot be deleted', {
      code: ErrorCode.UNPROCESSABLE_ENTITY,
    });
  }

  // Remove from BullMQ scheduler
  const { schedulerRegistry } = await import('../../jobs/scheduler-registry');
  await schedulerRegistry.removeSchedule(job.name);

  await queueRepository.delete(id);
}

export async function updateScheduledJob(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
  const { queueRepository } = await import('./queue.repository');
  const existing = await queueRepository.findById(id);
  if (!existing) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  const updated = await queueRepository.updateCronAndEnabled(id, dto);

  // Sync with BullMQ scheduler if cron or enabled changed
  if (dto.cronExpression !== undefined || dto.enabled !== undefined) {
    const { schedulerRegistry } = await import('../../jobs/scheduler-registry');
    await schedulerRegistry.updateSchedule(updated);
  }

  return updated;
}

export async function triggerScheduledJob(id: string, triggeredBy?: string): Promise<{ jobId: string }> {
  const { queueRepository } = await import('./queue.repository');
  const scheduled = await queueRepository.findById(id);
  if (!scheduled) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  const jobId = await jobDispatcher.enqueue(
    scheduled.queueName,
    scheduled.jobName,
    scheduled.jobData,
    { priority: 'high', attempts: scheduled.maxAttempts },
  );
  return { jobId };
}

// ── Execution Logs ────────────────────────────────────────────────────────────

export async function listExecutionLogs(
  scheduledJobId: string,
  page: number,
  size: number,
): Promise<{ items: JobExecutionLogRecord[]; total: number; page: number; size: number }> {
  await getScheduledJob(scheduledJobId); // 404 if not found
  const { queueRepository } = await import('./queue.repository');
  const result = await queueRepository.listExecutionLogs(scheduledJobId, page, size);
  return { ...result, page, size };
}

// ── Reports ───────────────────────────────────────────────────────────────────

export async function listReports(page: number, size: number, reportType?: string) {
  const { prisma } = await import('@common/db/prisma');
  const [items, total] = await Promise.all([
    prisma.jobReport.findMany({
      where: reportType ? { reportType } : undefined,
      orderBy: { generatedAt: 'desc' },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.jobReport.count({ where: reportType ? { reportType } : undefined }),
  ]);
  return { items, total, page, size };
}

export async function getReport(id: string) {
  const { prisma } = await import('@common/db/prisma');
  const report = await prisma.jobReport.findUnique({ where: { id } });
  if (!report) {
    throw new NotFoundException('Report not found', { code: ErrorCode.NOT_FOUND });
  }
  return report;
}
