import { z } from 'zod';
import { EVENT_COLOR_VALUES } from '@common/constants/event-color.constant';

export const createEventSchema = z.object({
  title: z.string().min(1).max(255),
  colorTag: z.enum(EVENT_COLOR_VALUES as [string, ...string[]]),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'eventDate must be in YYYY-MM-DD format'),
  timeOfDay: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'timeOfDay must be in HH:MM format')
    .optional(),
  description: z.string().max(500).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema.partial();

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const monthQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format'),
});

export type MonthQueryInput = z.infer<typeof monthQuerySchema>;

export const updateNotificationSettingSchema = z.object({
  advanceDays: z.union([z.literal(3), z.literal(5), z.literal(10)]),
  isEnabled: z.boolean(),
});

export type UpdateNotificationSettingInput = z.infer<typeof updateNotificationSettingSchema>;
