import { z } from 'zod';

export const createUwebhookSchema = z.object({});
export type CreateUwebhookDto = z.infer<typeof createUwebhookSchema>;
