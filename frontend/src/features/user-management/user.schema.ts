import { z } from 'zod';

export const createUserSchema = z.object({
  firstName: z.string().min(1, 'Bắt buộc').max(100),
  lastName: z.string().min(1, 'Bắt buộc').max(100),
  email: z.string().email('Email không hợp lệ'),
  username: z.string().regex(/^[a-zA-Z0-9_]*$/, 'Chỉ gồm chữ cái, số, gạch dưới').min(3, 'Tối thiểu 3 ký tự').max(50, 'Tối đa 50 ký tự').optional().or(z.literal('')),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  ranking: z.string().optional(),
  points: z.coerce.number().int().min(0, 'Không được âm').optional(),
  temporaryPassword: z.string().min(8, 'Tối thiểu 8 ký tự'),
  roleId: z.string().uuid('Vui lòng chọn vai trò'),
  status: z.enum(['active', 'suspended', 'banned']).default('active'),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  username: z.string().regex(/^[a-zA-Z0-9_]*$/, 'Chỉ gồm chữ cái, số, gạch dưới').min(3, 'Tối thiểu 3 ký tự').max(50, 'Tối đa 50 ký tự').optional().or(z.literal('')),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  ranking: z.string().optional(),
  points: z.coerce.number().int().min(0, 'Không được âm').optional(),
  roleId: z.string().uuid().optional(),
  status: z.enum(['active', 'suspended', 'banned']).optional(),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;
export type UpdateUserFormValues = z.infer<typeof updateUserSchema>;
