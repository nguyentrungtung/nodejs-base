import { z } from 'zod';

export const createRoleSchema = z.object({
  code: z.string().min(1).max(50).toUpperCase(),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

export const updateRoleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
});

export const assignPermissionsSchema = z.object({
  permissionIds: z.array(z.string().uuid()).min(1),
});

export const assignRolesSchema = z.object({
  roleIds: z.array(z.string().uuid()).min(1),
});

export type CreateRoleDto = z.infer<typeof createRoleSchema>;
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
export type AssignPermissionsDto = z.infer<typeof assignPermissionsSchema>;
export type AssignRolesDto = z.infer<typeof assignRolesSchema>;
