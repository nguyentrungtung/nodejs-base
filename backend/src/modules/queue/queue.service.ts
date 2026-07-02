import { jobDispatcher } from '@common/queue';
import { NotFoundException } from '@common/exception/not-found.exception';
import { UnprocessableException } from '@common/exception/unprocessable.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import { QUEUES } from '@common/queue/queue-registry';
import type { JobState, QueueStats } from '@common/queue';
import type { QueueOverview, ScheduledJobRecord, UpdateScheduledJobDto } from './queue.types';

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
  return job;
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

// ── Scheduled Jobs (extended in Phase 4) ─────────────────────────────────────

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

export async function updateScheduledJob(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
  const { queueRepository } = await import('./queue.repository');
  const existing = await queueRepository.findById(id);
  if (!existing) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  return queueRepository.updateCronAndEnabled(id, dto);
}

export async function triggerScheduledJob(id: string): Promise<{ jobId: string }> {
  const { queueRepository } = await import('./queue.repository');
  const scheduled = await queueRepository.findById(id);
  if (!scheduled) {
    throw new NotFoundException('Scheduled job not found', { code: ErrorCode.SCHEDULED_JOB_NOT_FOUND });
  }
  const jobId = await jobDispatcher.enqueue(
    scheduled.queueName,
    scheduled.jobName,
    scheduled.jobData,
    { priority: 'high' },
  );
  return { jobId };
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
