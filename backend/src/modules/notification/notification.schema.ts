import { z } from 'zod';

export const dispatchNotificationSchema = z.object({
  userId: z.string().uuid(),
  type: z.string().min(1),
  title: z.string().min(1).max(255),
  body: z.string().min(1).max(1000),
  payload: z.record(z.unknown()).optional(),
  channels: z.array(z.enum(['inapp', 'email', 'push', 'sms'])).min(1),
});

export type DispatchNotificationInput = z.infer<typeof dispatchNotificationSchema>;

export const updatePreferencesSchema = z.object({
  preferences: z.array(
    z.object({
      channel: z.enum(['inapp', 'email', 'push', 'sms']),
      type: z.string().min(1),
      enabled: z.boolean(),
    }),
  ).min(1),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;

export const createBroadcastSchema = z
  .object({
    title: z.string().min(1).max(255),
    body: z.string().min(1).max(2000),
    channels: z.array(z.enum(['inapp', 'email', 'push', 'sms'])).min(1),
    targetScope: z.enum(['all', 'role']),
    targetRoleId: z.string().uuid().optional(),
    type: z.string().min(1).max(100).default('broadcast.announcement'),
  })
  .refine((d) => d.targetScope !== 'role' || !!d.targetRoleId, {
    message: 'targetRoleId is required when targetScope is "role"',
    path: ['targetRoleId'],
  });

export type CreateBroadcastInput = z.infer<typeof createBroadcastSchema>;
