import { z } from 'zod';

const MAX_RANGE_DAYS = 365;

export const TimeRangeSchema = z
  .object({
    from: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'from must be YYYY-MM-DD')
      .transform((s) => new Date(s + 'T00:00:00.000Z')),
    to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'to must be YYYY-MM-DD')
      .transform((s) => new Date(s + 'T23:59:59.999Z')),
  })
  .refine((d) => d.from < d.to, { message: 'from must be before to' })
  .refine(
    (d) => (d.to.getTime() - d.from.getTime()) / 86_400_000 <= MAX_RANGE_DAYS,
    { message: `Date range cannot exceed ${MAX_RANGE_DAYS} days` }
  );

export const ExportReportSchema = z.object({
  reportType: z.enum(['user-activity', 'storage', 'notifications', 'jobs', 'audit-activity']),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const AuditActivityQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'from must be YYYY-MM-DD'),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'to must be YYYY-MM-DD'),
  action: z.string().optional(),
});
