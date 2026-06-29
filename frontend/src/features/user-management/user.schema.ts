import { z } from 'zod';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
const PASSWORD_MSG = 'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt (@$!%*?&)';
const USERNAME_REGEX = /^[a-zA-Z0-9_]*$/;

export const createUserSchema = z.object({
  firstName: z.string().min(1, 'Bắt buộc').max(100, 'Tối đa 100 ký tự'),
  lastName: z.string().min(1, 'Bắt buộc').max(100, 'Tối đa 100 ký tự'),
  email: z.string().email('Email không hợp lệ'),
  username: z
    .string()
    .regex(USERNAME_REGEX, 'Chỉ gồm chữ cái, số, gạch dưới')
    .min(3, 'Tối thiểu 3 ký tự')
    .max(50, 'Tối đa 50 ký tự')
    .optional()
    .or(z.literal('')),
  phoneNumber: z.string().max(30, 'Tối đa 30 ký tự').optional().or(z.literal('')),
  address: z.string().max(500, 'Tối đa 500 ký tự').optional(),
  city: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  country: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  ranking: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  points: z.coerce.number().int().min(0, 'Không được âm').optional(),
  temporaryPassword: z
    .string()
    .min(8, 'Tối thiểu 8 ký tự')
    .regex(PASSWORD_REGEX, PASSWORD_MSG),
  roleId: z.string().uuid('Vui lòng chọn vai trò'),
  status: z.enum(['active', 'suspended', 'banned']).default('active'),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1, 'Bắt buộc').max(100, 'Tối đa 100 ký tự').optional(),
  lastName: z.string().min(1, 'Bắt buộc').max(100, 'Tối đa 100 ký tự').optional(),
  username: z
    .string()
    .regex(USERNAME_REGEX, 'Chỉ gồm chữ cái, số, gạch dưới')
    .min(3, 'Tối thiểu 3 ký tự')
    .max(50, 'Tối đa 50 ký tự')
    .optional()
    .or(z.literal('')),
  phoneNumber: z.string().max(30, 'Tối đa 30 ký tự').optional().or(z.literal('')),
  address: z.string().max(500, 'Tối đa 500 ký tự').optional(),
  city: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  country: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  ranking: z.string().max(100, 'Tối đa 100 ký tự').optional(),
  points: z.coerce.number().int().min(0, 'Không được âm').optional(),
  roleId: z.string().uuid().optional(),
  status: z.enum(['active', 'suspended', 'banned']).optional(),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;
export type UpdateUserFormValues = z.infer<typeof updateUserSchema>;
