import { z } from 'zod';

export const createUeventUcalendarSchema = z.object({});
export type CreateUeventUcalendarDto = z.infer<typeof createUeventUcalendarSchema>;
