import { z } from 'zod';

export const CreateWebhookEndpointSchema = z.object({
  name: z.string().min(1).max(100),
  targetUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://'), {
      message: 'Target URL must use HTTPS',
    }),
  eventTypes: z.array(z.string().min(1)).min(1, 'At least one event type required'),
  fieldExclusions: z.array(z.string()).default([]),
});

export const UpdateWebhookEndpointSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  targetUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://'), {
      message: 'Target URL must use HTTPS',
    })
    .optional(),
  eventTypes: z.array(z.string().min(1)).min(1).optional(),
  fieldExclusions: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export const ListDeliveriesQuerySchema = z.object({
  status: z
    .enum(['pending', 'retrying', 'success', 'permanently_failed'])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateWebhookEndpointDto = z.infer<typeof CreateWebhookEndpointSchema>;
export type UpdateWebhookEndpointDto = z.infer<typeof UpdateWebhookEndpointSchema>;
export type ListDeliveriesQueryDto = z.infer<typeof ListDeliveriesQuerySchema>;
