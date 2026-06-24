import { z } from 'zod';

export const createRoleSchema = z.object({
  code: z
    .string()
    .min(1, 'Bắt buộc')
    .max(50)
    .regex(/^[A-Z_]+$/, 'Chỉ được dùng chữ hoa và dấu gạch dưới (VD: ADMIN, SUPER_ADMIN)'),
  name: z.string().min(1, 'Bắt buộc').max(100),
  description: z.string().max(500).optional().or(z.literal('')),
  permissionIds: z.array(z.string().uuid()).min(1, 'Vui lòng chọn ít nhất 1 quyền'),
});

export const updateRoleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().or(z.literal('')),
  permissionIds: z.array(z.string().uuid()).min(1, 'Vui lòng chọn ít nhất 1 quyền').optional(),
});

export type CreateRoleFormValues = z.infer<typeof createRoleSchema>;
export type UpdateRoleFormValues = z.infer<typeof updateRoleSchema>;
