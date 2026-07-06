import { z } from 'zod';

const FOLDER_NAME_MAX = 255;

export const createFolderSchema = z.object({
  name: z
    .string()
    .min(1, 'Folder name is required')
    .max(FOLDER_NAME_MAX, `Folder name must be at most ${FOLDER_NAME_MAX} characters`)
    .refine((v) => !v.includes('/') && !v.includes('\\'), 'Folder name cannot contain slashes'),
  parentId: z.string().uuid('Invalid parent folder ID').nullable().optional(),
});

export const updateFolderSchema = z.object({
  name: z
    .string()
    .min(1, 'Folder name is required')
    .max(FOLDER_NAME_MAX, `Folder name must be at most ${FOLDER_NAME_MAX} characters`)
    .refine((v) => !v.includes('/') && !v.includes('\\'), 'Folder name cannot contain slashes'),
});

export const moveFolderSchema = z.object({
  targetParentId: z.string().uuid('Invalid target parent folder ID').nullable(),
});

export type CreateFolderDto = z.infer<typeof createFolderSchema>;
export type UpdateFolderDto = z.infer<typeof updateFolderSchema>;
export type MoveFolderDto = z.infer<typeof moveFolderSchema>;
