import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const newSettings = [
  {
    key: 'push.fcm_service_account',
    value: '',
    type: 'string',
    group: 'push',
    isPublic: false,
    description: 'Firebase service account JSON blob for FCM push notifications',
  },
  {
    key: 'sms.twilio_account_sid',
    value: '',
    type: 'string',
    group: 'sms',
    isPublic: false,
    description: 'Twilio account SID',
  },
  {
    key: 'sms.twilio_auth_token',
    value: '',
    type: 'string',
    group: 'sms',
    isPublic: false,
    description: 'Twilio auth token',
  },
  {
    key: 'sms.twilio_from_number',
    value: '',
    type: 'string',
    group: 'sms',
    isPublic: false,
    description: 'Twilio sender phone number (e.g. +15005550006)',
  },
  {
    key: 'notification.dedup_window_hours',
    value: '24',
    type: 'string',
    group: 'notification',
    isPublic: false,
    description: 'Deduplication window in hours for notification dispatch',
  },
  {
    key: 'notification.retention_days',
    value: '90',
    type: 'string',
    group: 'notification',
    isPublic: false,
    description: 'Number of days to retain notification records before cleanup',
  },
];

const notificationScheduledJobs = [
  {
    name: 'notification-cleanup',
    displayName: 'Notification Cleanup',
    cronExpression: '0 3 * * *',
    queueName: 'notification',
    jobName: 'notification.cleanup',
    jobData: {},
    maxAttempts: 1,
    enabled: true,
    isSystem: true,
    description: 'Delete notifications older than notification.retention_days setting',
  },
];

export async function seed11Notification() {
  for (const s of newSettings) {
    await prisma.setting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // Upsert notification permission
  await prisma.permission.upsert({
    where: { code: 'notification.manage' },
    update: { description: 'Manage broadcast notifications' },
    create: { code: 'notification.manage', module: 'notification', description: 'Manage broadcast notifications' },
  });

  // Assign notification.manage to SUPER_ADMIN
  const superAdminRole = await prisma.role.findFirst({ where: { code: 'SUPER_ADMIN' } });
  const managePerm = await prisma.permission.findUnique({ where: { code: 'notification.manage' } });
  if (superAdminRole && managePerm) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdminRole.id, permissionId: managePerm.id } },
      update: {},
      create: { roleId: superAdminRole.id, permissionId: managePerm.id },
    });
  }

  // Upsert scheduled cleanup job
  for (const job of notificationScheduledJobs) {
    await prisma.scheduledJob.upsert({
      where: { name: job.name },
      update: { displayName: job.displayName, description: job.description },
      create: job,
    });
  }

  console.log(`✔ 11_notification — ${newSettings.length} settings keys, permissions, and scheduled job seeded`);
}

if (require.main === module) {
  seed11Notification()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
