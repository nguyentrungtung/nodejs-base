import { jobDispatcher } from '@common/queue';
import { logger } from '@common/logger/logger';
import { sanitizeStackTrace } from '@common/utils/sanitize-stack.util';
import { queueRepository } from '../modules/queue/queue.repository';
import type { ScheduledJobRecord } from '../modules/queue/queue.types';

class SchedulerRegistry {
  async loadFromDatabase(): Promise<void> {
    const jobs = await queueRepository.findEnabled();
    logger.info({ count: jobs.length }, 'Loading scheduled jobs from database');

    for (const job of jobs) {
      try {
        await jobDispatcher.upsertSchedule(
          job.name,
          job.cronExpression,
          job.queueName,
          job.jobName,
          job.jobData,
        );
        logger.debug({ name: job.name, cron: job.cronExpression }, 'Scheduled job registered');
      } catch (err) {
        logger.error({ name: job.name, err }, 'Failed to register scheduled job');
      }
    }
  }

  async addSchedule(job: ScheduledJobRecord): Promise<void> {
    if (job.enabled) {
      await jobDispatcher.upsertSchedule(
        job.name,
        job.cronExpression,
        job.queueName,
        job.jobName,
        job.jobData,
      );
      logger.info({ name: job.name, cron: job.cronExpression }, 'Schedule added');
    }
  }

  async removeSchedule(name: string): Promise<void> {
    const jobs = await queueRepository.findAll();
    const job = jobs.find((j) => j.name === name);
    if (job) {
      await jobDispatcher.removeSchedule(name, job.queueName);
      logger.info({ name }, 'Schedule removed');
    }
  }

  async updateSchedule(job: ScheduledJobRecord): Promise<void> {
    if (job.enabled) {
      await jobDispatcher.upsertSchedule(
        job.name,
        job.cronExpression,
        job.queueName,
        job.jobName,
        job.jobData,
      );
      logger.info({ name: job.name, cron: job.cronExpression }, 'Schedule updated');
    } else {
      await jobDispatcher.removeSchedule(job.name, job.queueName);
      logger.info({ name: job.name }, 'Schedule disabled and removed');
    }
  }

  async triggerNow(id: string): Promise<string> {
    const job = await queueRepository.findById(id);
    if (!job) throw new Error(`Scheduled job ${id} not found`);

    const jobId = await jobDispatcher.enqueue(
      job.queueName,
      job.jobName,
      job.jobData,
      { priority: 'high', attempts: job.maxAttempts },
    );
    logger.info({ name: job.name, jobId }, 'Scheduled job triggered manually');
    return jobId;
  }

  async recordRun(
    name: string,
    success: boolean,
    error?: string,
    triggeredBy = 'scheduled',
  ): Promise<void> {
    const jobs = await queueRepository.findAll();
    const job = jobs.find((j) => j.name === name);
    if (!job) return;

    const startedAt = new Date();
    const finishedAt = new Date();
    const durationMs = finishedAt.getTime() - startedAt.getTime();
    const sanitizedError = sanitizeStackTrace(error ?? null);

    await Promise.all([
      queueRepository.recordRun(job.id, success, sanitizedError ?? undefined),
      queueRepository.createExecutionLog({
        scheduledJobId: job.id,
        startedAt,
        finishedAt,
        durationMs,
        success,
        errorMessage: sanitizedError ?? undefined,
        triggeredBy,
      }),
    ]);
  }

  async pruneExecutionLogs(): Promise<number> {
    const { prisma } = await import('@common/db/prisma');
    const setting = await (prisma as any).setting.findUnique({
      where: { key: 'queue.maintenance.execution_log_retention_days' },
    });
    const retentionDays = typeof setting?.value === 'number' ? setting.value : 90;
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const deleted = await queueRepository.pruneExecutionLogs(cutoff);
    logger.info({ deleted, retentionDays }, 'Pruned old execution logs');
    return deleted;
  }
}

export const schedulerRegistry = new SchedulerRegistry();
