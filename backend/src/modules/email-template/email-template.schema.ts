import { z } from 'zod';

const LAYOUT_TYPES = ['full', 'container'] as const;

const updateParamSchema = z.object({
  paramKey: z.string().regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().trim().max(200).optional(),
  description: z.string().trim().nullish(),
  exampleValue: z.string().trim().max(500).nullish(),
  sortOrder: z.number().int().default(0),
});

export const createEmailTemplateSchema = z.object({
  name: z.string().trim().min(2).max(200),
  categoryId: z.string().uuid(),
  subject: z.string().trim().min(1).max(500),
  bodyHtml: z.string().trim().min(1).max(512000),
  layoutType: z.enum(LAYOUT_TYPES).default('container'),
  params: z.array(updateParamSchema).optional(),
});

export const updateEmailTemplateSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  categoryId: z.string().uuid().optional(),
  subject: z.string().trim().min(1).max(500).optional(),
  bodyHtml: z.string().trim().max(512000).optional(),
  layoutType: z.enum(LAYOUT_TYPES).optional(),
  isActive: z.boolean().optional(),
  params: z.array(updateParamSchema).optional(),
});

export const toggleActiveSchema = z.object({
  isActive: z.boolean(),
});

export const previewRequestSchema = z.object({
  params: z.record(z.string(), z.string()),
});

export type CreateEmailTemplateDto = z.infer<typeof createEmailTemplateSchema>;
export type UpdateEmailTemplateDto = z.infer<typeof updateEmailTemplateSchema>;
export type ToggleActiveDto = z.infer<typeof toggleActiveSchema>;
export type PreviewRequestDto = z.infer<typeof previewRequestSchema>;
export type UpdateParamSchemaDto = z.infer<typeof updateParamSchema>;
