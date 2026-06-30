// Pure TypeScript domain types — no Prisma imports

import { z } from 'zod';
import { createEventSchema, updateEventSchema, updateNotificationSettingSchema } from './event-calendar.schema';

export interface EventSummary {
  id: string;
  title: string;
  colorTag: string;
  eventDate: string; // YYYY-MM-DD
  timeOfDay: string | null;
  description: string | null;
}

export interface EventDetail extends EventSummary {
  createdAt: Date;
  updatedAt: Date;
}

export type CreateEventDto = z.infer<typeof createEventSchema>;

export type UpdateEventDto = z.infer<typeof updateEventSchema>;

export interface EventNotificationSummary {
  id: string;
  triggerType: string;
  triggeredAt: Date;
  event: {
    id: string;
    title: string;
    colorTag: string;
    eventDate: string; // YYYY-MM-DD
    timeOfDay: string | null;
  };
}

export interface EventNotificationSettingDto {
  advanceDays: number;
  isEnabled: boolean;
}

export type UpdateNotificationSettingDto = z.infer<typeof updateNotificationSettingSchema>;
