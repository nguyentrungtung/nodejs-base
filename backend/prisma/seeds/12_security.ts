import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const securitySettings = [
  {
    key: 'security.require_2fa',
    value: false,
    type: 'boolean',
    group: 'security',
    isPublic: false,
    description: 'Force all users to enable 2FA before accessing the app',
  },
  {
    key: 'security.lockout_enabled',
    value: true,
    type: 'boolean',
    group: 'security',
    isPublic: false,
    description: 'Enable automatic account lockout after repeated failed login attempts',
  },
  {
    key: 'security.lockout_threshold',
    value: 5,
    type: 'number',
    group: 'security',
    isPublic: false,
    description: 'Number of consecutive failed login attempts before locking the account',
  },
  {
    key: 'security.lockout_duration_min',
    value: 15,
    type: 'number',
    group: 'security',
    isPublic: false,
    description: 'Duration in minutes to lock an account after exceeding the threshold',
  },
  {
    key: 'security.password_min_length',
    value: 8,
    type: 'number',
    group: 'security',
    isPublic: false,
    description: 'Minimum password length',
  },
  {
    key: 'security.password_require_upper',
    value: false,
    type: 'boolean',
    group: 'security',
    isPublic: false,
    description: 'Require at least one uppercase letter in passwords',
  },
  {
    key: 'security.password_require_number',
    value: true,
    type: 'boolean',
    group: 'security',
    isPublic: false,
    description: 'Require at least one numeric digit in passwords',
  },
  {
    key: 'security.password_require_special',
    value: false,
    type: 'boolean',
    group: 'security',
    isPublic: false,
    description: 'Require at least one special character in passwords',
  },
  {
    key: 'security.max_sessions_per_user',
    value: 10,
    type: 'number',
    group: 'security',
    isPublic: false,
    description: 'Maximum number of active refresh tokens (sessions) allowed per user',
  },
];

export async function seed12Security() {
  for (const setting of securitySettings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
  console.log(`✔ 12_security — ${securitySettings.length} security settings seeded`);
}
