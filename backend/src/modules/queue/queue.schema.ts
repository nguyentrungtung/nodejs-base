import { z } from 'zod';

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

const CRON_REGEX = /^(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)\s+(\*|[0-9,\-\/]+)$/;

export const updateScheduledJobSchema = z
  .object({
    cronExpression: z.string().regex(CRON_REGEX, 'Invalid cron expression (must be 5-part cron)').optional(),
    enabled: z.boolean().optional(),
  })
  .refine((d) => d.cronExpression !== undefined || d.enabled !== undefined, {
    message: 'At least one of cronExpression or enabled must be provided',
  });

export type ListJobsQueryDto = z.infer<typeof listJobsQuerySchema>;
export type UpdateScheduledJobBody = z.infer<typeof updateScheduledJobSchema>;
