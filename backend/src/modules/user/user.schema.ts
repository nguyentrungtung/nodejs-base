import { z } from 'zod';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
const PASSWORD_RULES = 'Password must contain uppercase, lowercase, digit, and special character (@$!%*?&)';

const USERNAME_REGEX = /^[a-zA-Z0-9_]*$/;

export const ExportQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(['active', 'suspended', 'banned']).optional(),
});
export type ExportQuery = z.infer<typeof ExportQuerySchema>;

export const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  displayName: z.string().max(150).optional(),
  locale: z.string().min(2).max(10).optional(),
  timezone: z.string().max(50).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).regex(PASSWORD_REGEX, PASSWORD_RULES),
});

export const updateStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'banned']),
});

export const adminCreateUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  temporaryPassword: z.string().min(8, 'Password must be at least 8 characters').regex(PASSWORD_REGEX, PASSWORD_RULES),
  username: z
    .string()
    .regex(USERNAME_REGEX, 'Username may only contain letters, numbers, and underscores')
    .min(3, 'Minimum 3 characters')
    .max(50, 'Maximum 50 characters')
    .optional()
    .or(z.literal('')),
  phoneNumber: z.string().max(30).optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  ranking: z.string().max(100).optional(),
  points: z.number().int().min(0).optional(),
  roleId: z.string().uuid('Invalid role ID').optional(),
  roleIds: z.array(z.string().uuid()).optional(),
  status: z.enum(['active', 'suspended', 'banned']).optional().default('active'),
});

export const adminUpdateUserSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  displayName: z.string().max(150).optional(),
  username: z
    .string()
    .regex(USERNAME_REGEX, 'Username may only contain letters, numbers, and underscores')
    .min(3)
    .max(50)
    .optional()
    .or(z.literal('')),
  phoneNumber: z.string().max(30).optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  ranking: z.string().max(100).optional(),
  points: z.number().int().min(0).optional(),
  locale: z.string().min(2).max(10).optional(),
  timezone: z.string().max(50).optional(),
  roleId: z.string().uuid().optional(),
  roleIds: z.array(z.string().uuid()).optional(),
  status: z.enum(['active', 'suspended', 'banned']).optional(),
});

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export type UpdateStatusDto = z.infer<typeof updateStatusSchema>;
export type AdminCreateUserDto = z.infer<typeof adminCreateUserSchema>;
export type AdminUpdateUserDto = z.infer<typeof adminUpdateUserSchema>;

export const confirmTotpSchema = z.object({
  setupToken: z.string().min(1),
  totpCode: z.string().min(6).max(8),
});

export const disableTotpSchema = z.object({
  totpCode: z.string().min(6).max(8),
});

export const regenerateTotpSchema = z.object({
  totpCode: z.string().min(6).max(8),
});

export type ConfirmTotpDto = z.infer<typeof confirmTotpSchema>;
export type DisableTotpDto = z.infer<typeof disableTotpSchema>;
export type RegenerateTotpDto = z.infer<typeof regenerateTotpSchema>;
