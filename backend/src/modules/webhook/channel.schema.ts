import { z } from 'zod';

const SLUG_PATTERN = /^[a-z0-9-]+$/;

export const CreateChannelSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).regex(SLUG_PATTERN, 'Slug must be lowercase alphanumeric with hyphens'),
  rateLimit: z.number().int().min(1).max(10000).default(100),
  ipAllowlist: z.array(z.string().min(1)).nullable().default(null),
});

export const UpdateChannelSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  rateLimit: z.number().int().min(1).max(10000).optional(),
  ipAllowlist: z.array(z.string().min(1)).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const ListLogsQuerySchema = z.object({
  status: z
    .enum(['success', 'failed', 'rejected', 'unhandled', 'duplicate'])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateChannelDto = z.infer<typeof CreateChannelSchema>;
export type UpdateChannelDto = z.infer<typeof UpdateChannelSchema>;
export type ListLogsQueryDto = z.infer<typeof ListLogsQuerySchema>;
