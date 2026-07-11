import { z } from 'zod';

export const updateSettingSchema = z.object({
  value: z.unknown(),
  description: z.string().optional(),
});

export type UpdateSettingDto = z.infer<typeof updateSettingSchema>;

export const testEmailConnectionSchema = z.object({
  protocol: z.enum(['smtp', 'api']).default('smtp'),
  provider: z.enum(['smtp', 'sendgrid', 'mailgun', 'ses', 'gmail']).default('smtp'),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpSecurity: z.enum(['tls', 'ssl', 'none']).optional(),
  smtpUsername: z.string().optional(),
  smtpPassword: z.string().optional(),
  fromAddress: z.string().email('Invalid from address').optional(),
  apiKey: z.string().optional(),
  domain: z.string().optional(),
  region: z.string().optional(),
  accessKey: z.string().optional(),
  secretKey: z.string().optional(),
});

export type TestEmailConnectionDto = z.infer<typeof testEmailConnectionSchema>;

export const testStorageConnectionSchema = z.object({
  provider: z.enum(['local', 's3', 'minio', 'gcs']),
  region: z.string().optional(),
  endpoint: z.string().optional(),
  bucket: z.string().optional(),
  accessKey: z.string().optional(),
  secretKey: z.string().optional(),
});

export type TestStorageConnectionDto = z.infer<typeof testStorageConnectionSchema>;

export const securitySettingsUpdateSchema = z.object({
  'security.require_2fa': z.boolean().optional(),
  'security.lockout_enabled': z.boolean().optional(),
  'security.lockout_threshold': z.number().int().min(3).max(20).optional(),
  'security.lockout_duration_min': z.number().int().min(5).max(1440).optional(),
  'security.password_min_length': z.number().int().min(6).max(128).optional(),
  'security.password_require_upper': z.boolean().optional(),
  'security.password_require_number': z.boolean().optional(),
  'security.password_require_special': z.boolean().optional(),
  'security.max_sessions_per_user': z.number().int().min(1).max(100).optional(),
});

export type SecuritySettingsUpdateDto = z.infer<typeof securitySettingsUpdateSchema>;
