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
