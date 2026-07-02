import { prisma } from '@common/db/prisma';
import type { ScheduledJobRecord, UpdateScheduledJobDto } from './queue.types';

function mapScheduledJob(row: {
  id: string;
  name: string;
  displayName: string;
  cronExpression: string;
  queueName: string;
  jobName: string;
  jobData: unknown;
  enabled: boolean;
  description: string | null;
  lastRunAt: Date | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): ScheduledJobRecord {
  return {
    ...row,
    jobData: (row.jobData as Record<string, unknown>) ?? {},
  };
}

export const queueRepository = {
  async findAll(): Promise<ScheduledJobRecord[]> {
    const rows = await prisma.scheduledJob.findMany({ orderBy: { name: 'asc' } });
    return rows.map(mapScheduledJob);
  },

  async findById(id: string): Promise<ScheduledJobRecord | null> {
    const row = await prisma.scheduledJob.findUnique({ where: { id } });
    return row ? mapScheduledJob(row) : null;
  },

  async findEnabled(): Promise<ScheduledJobRecord[]> {
    const rows = await prisma.scheduledJob.findMany({ where: { enabled: true } });
    return rows.map(mapScheduledJob);
  },

  async updateCronAndEnabled(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
    const row = await prisma.scheduledJob.update({
      where: { id },
      data: {
        ...(dto.cronExpression !== undefined && { cronExpression: dto.cronExpression }),
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
      },
    });
    return mapScheduledJob(row);
  },

  async recordRun(id: string, success: boolean, error?: string): Promise<void> {
    await prisma.scheduledJob.update({
      where: { id },
      data: {
        lastRunAt: new Date(),
        lastRunSuccess: success,
        lastRunError: error ?? null,
      },
    });
  },

  async updateNextRunAt(id: string, nextRunAt: Date): Promise<void> {
    await prisma.scheduledJob.update({ where: { id }, data: { nextRunAt } });
  },
};
