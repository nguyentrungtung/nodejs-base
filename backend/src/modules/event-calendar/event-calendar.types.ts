// Pure TypeScript domain types — no Prisma imports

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

export interface CreateEventDto {
  title: string;
  colorTag: string;
  eventDate: string; // YYYY-MM-DD
  timeOfDay?: string;
  description?: string;
}

export type UpdateEventDto = Partial<CreateEventDto>;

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

export interface UpdateNotificationSettingDto {
  advanceDays: 3 | 5 | 10;
  isEnabled: boolean;
}
