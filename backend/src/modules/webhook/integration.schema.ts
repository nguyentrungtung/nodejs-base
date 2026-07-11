import { z } from 'zod';

const ConnectorTypeSchema = z.enum(['slack', 'zapier', 'woocommerce']);

export const ConnectIntegrationSchema = z.object({
  connectorType: ConnectorTypeSchema,
  name: z.string().min(1).max(100),
  config: z.record(z.unknown()),
  subscribedEvents: z.array(z.string().min(1)).min(1, 'At least one event type required'),
});

export const UpdateIntegrationSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  config: z.record(z.unknown()).optional(),
  subscribedEvents: z.array(z.string().min(1)).min(1).optional(),
  isActive: z.boolean().optional(),
});

export type ConnectIntegrationDto = z.infer<typeof ConnectIntegrationSchema>;
export type UpdateIntegrationDto = z.infer<typeof UpdateIntegrationSchema>;
