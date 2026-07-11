import { z } from 'zod';
import { parseExpression } from 'cron-parser';
import { QUEUES } from '@common/queue';

export const listJobsQuerySchema = z.object({
  state: z.enum(['waiting', 'active', 'completed', 'failed', 'delayed']).default('failed'),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
});

export const queueNameParamSchema = z.object({
  queueName: z.string().min(1),
});

export const jobParamsSchema = z.object({
  queueName: z.string().min(1),
  jobId: z.string().min(1),
});

export const scheduledJobIdParamSchema = z.object({
  id: z.string().uuid(),
});

const semanticCronSchema = z.string().refine(
  (val) => {
    try {
      parseExpression(val);
      return true;
    } catch {
      return false;
    }
  },
  { message: 'Invalid cron expression — out-of-range field or invalid syntax' },
);

const QUEUE_VALUES = Object.values(QUEUES) as [string, ...string[]];

export const createScheduledJobSchema = z.object({
  name: z
    .string()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits, and hyphens only'),
  displayName: z.string().min(1).max(200),
  jobName: z.string().min(1),
  queueName: z.enum(QUEUE_VALUES as [string, ...string[]]),
  cronExpression: semanticCronSchema,
  maxAttempts: z.number().int().min(1).max(10).default(3),
  description: z.string().max(500).optional(),
  jobData: z.record(z.unknown()).default({}),
});

export const updateScheduledJobSchema = z
  .object({
    cronExpression: semanticCronSchema.optional(),
    maxAttempts: z.number().int().min(1).max(10).optional(),
    enabled: z.boolean().optional(),
    description: z.string().max(500).optional(),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'At least one field must be provided',
  );

export const listExecutionLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListJobsQueryDto = z.infer<typeof listJobsQuerySchema>;
export type CreateScheduledJobBody = z.infer<typeof createScheduledJobSchema>;
export type UpdateScheduledJobBody = z.infer<typeof updateScheduledJobSchema>;
export type ListExecutionLogsQuery = z.infer<typeof listExecutionLogsQuerySchema>;
