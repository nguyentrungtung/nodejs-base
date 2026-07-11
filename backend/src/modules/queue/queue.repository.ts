import { prisma } from '@common/db/prisma';
import type {
  ScheduledJobRecord,
  CreateScheduledJobDto,
  UpdateScheduledJobDto,
  JobExecutionLogRecord,
} from './queue.types';

function mapScheduledJob(row: {
  id: string;
  name: string;
  displayName: string;
  cronExpression: string;
  queueName: string;
  jobName: string;
  jobData: unknown;
  maxAttempts: number;
  enabled: boolean;
  isSystem: boolean;
  description: string | null;
  lastRunAt: Date | null;
  lastRunSuccess: boolean | null;
  lastRunError: string | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}): ScheduledJobRecord {
  return {
    ...row,
    jobData: (row.jobData as Record<string, unknown>) ?? {},
  };
}

function mapExecutionLog(row: {
  id: string;
  scheduledJobId: string;
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
  success: boolean;
  errorMessage: string | null;
  triggeredBy: string;
  createdAt: Date;
}): JobExecutionLogRecord {
  return row;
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

  async create(dto: CreateScheduledJobDto): Promise<ScheduledJobRecord> {
    const row = await prisma.scheduledJob.create({
      data: {
        name: dto.name,
        displayName: dto.displayName,
        jobName: dto.jobName,
        queueName: dto.queueName,
        cronExpression: dto.cronExpression,
        maxAttempts: dto.maxAttempts ?? 3,
        description: dto.description ?? null,
        jobData: (dto.jobData ?? {}) as import('@prisma/client').Prisma.InputJsonValue,
        enabled: true,
        isSystem: false,
        createdBy: dto.createdBy ?? null,
        updatedBy: dto.createdBy ?? null,
      },
    });
    return mapScheduledJob(row);
  },

  async delete(id: string): Promise<void> {
    // P34 delete pipeline: remove children before parent (no DB-level FK cascade)
    await prisma.jobExecutionLog.deleteMany({ where: { scheduledJobId: id } });
    await prisma.scheduledJob.delete({ where: { id } });
  },

  async update(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
    const row = await prisma.scheduledJob.update({
      where: { id },
      data: {
        ...(dto.cronExpression !== undefined && { cronExpression: dto.cronExpression }),
        ...(dto.maxAttempts !== undefined && { maxAttempts: dto.maxAttempts }),
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.updatedBy !== undefined && { updatedBy: dto.updatedBy }),
      },
    });
    return mapScheduledJob(row);
  },

  // Keep for backwards compat (used by scheduler-registry)
  async updateCronAndEnabled(id: string, dto: UpdateScheduledJobDto): Promise<ScheduledJobRecord> {
    return this.update(id, dto);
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

  async createExecutionLog(data: {
    scheduledJobId: string;
    startedAt: Date;
    finishedAt?: Date;
    durationMs?: number;
    success: boolean;
    errorMessage?: string;
    triggeredBy?: string;
  }): Promise<JobExecutionLogRecord> {
    const row = await prisma.jobExecutionLog.create({
      data: {
        scheduledJobId: data.scheduledJobId,
        startedAt: data.startedAt,
        finishedAt: data.finishedAt ?? null,
        durationMs: data.durationMs ?? null,
        success: data.success,
        errorMessage: data.errorMessage ?? null,
        triggeredBy: data.triggeredBy ?? 'scheduled',
      },
    });
    return mapExecutionLog(row);
  },

  async listExecutionLogs(
    scheduledJobId: string,
    page: number,
    size: number,
  ): Promise<{ items: JobExecutionLogRecord[]; total: number }> {
    const skip = (page - 1) * size;
    const [rows, total] = await Promise.all([
      prisma.jobExecutionLog.findMany({
        where: { scheduledJobId },
        orderBy: { startedAt: 'desc' },
        skip,
        take: size,
      }),
      prisma.jobExecutionLog.count({ where: { scheduledJobId } }),
    ]);
    return { items: rows.map(mapExecutionLog), total };
  },

  async pruneExecutionLogs(before: Date): Promise<number> {
    const result = await prisma.jobExecutionLog.deleteMany({
      where: { startedAt: { lt: before } },
    });
    return result.count;
  },
};
