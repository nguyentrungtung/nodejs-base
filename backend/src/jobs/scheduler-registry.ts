import { jobDispatcher } from '@common/queue';
import { logger } from '@common/logger/logger';
import { queueRepository } from '../modules/queue/queue.repository';
import type { UpdateScheduledJobDto } from '../modules/queue/queue.types';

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

  async updateSchedule(id: string, dto: UpdateScheduledJobDto): Promise<void> {
    const job = await queueRepository.findById(id);
    if (!job) throw new Error(`Scheduled job ${id} not found`);

    const updated = await queueRepository.updateCronAndEnabled(id, dto);

    if (updated.enabled) {
      await jobDispatcher.upsertSchedule(
        updated.name,
        updated.cronExpression,
        updated.queueName,
        updated.jobName,
        updated.jobData,
      );
      logger.info({ name: updated.name, cron: updated.cronExpression }, 'Schedule updated');
    } else {
      await jobDispatcher.removeSchedule(updated.name, updated.queueName);
      logger.info({ name: updated.name }, 'Schedule disabled and removed');
    }
  }

  async triggerNow(id: string): Promise<string> {
    const job = await queueRepository.findById(id);
    if (!job) throw new Error(`Scheduled job ${id} not found`);

    const jobId = await jobDispatcher.enqueue(
      job.queueName,
      job.jobName,
      job.jobData,
      { priority: 'high' },
    );
    logger.info({ name: job.name, jobId }, 'Scheduled job triggered manually');
    return jobId;
  }

  async recordRun(name: string, success: boolean, error?: string): Promise<void> {
    const jobs = await queueRepository.findAll();
    const job = jobs.find((j) => j.name === name);
    if (job) {
      await queueRepository.recordRun(job.id, success, error);
    }
  }
}

export const schedulerRegistry = new SchedulerRegistry();
