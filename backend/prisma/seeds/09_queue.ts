import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const queuePermissions = [
  { code: 'queue.read', module: 'queue', description: 'View queue stats, job details, scheduled jobs, reports' },
  { code: 'queue.manage', module: 'queue', description: 'Retry/remove jobs, drain queues, update schedules, trigger jobs' },
];

const defaultScheduledJobs = [
  {
    name: 'nightly-report',
    displayName: 'Nightly Report Generation',
    cronExpression: '0 2 * * *',
    queueName: 'low',
    jobName: 'report.generate-nightly',
    jobData: {},
    enabled: true,
    description: 'Generates nightly system summary report and optionally emails it to configured recipients',
  },
  {
    name: 'user-lifecycle',
    displayName: 'User Lifecycle Evaluation',
    cronExpression: '0 3 * * *',
    queueName: 'lifecycle',
    jobName: 'lifecycle.evaluate-users',
    jobData: {},
    enabled: true,
    description: 'Activates/deactivates users based on configurable rules (email verification, inactivity)',
  },
  {
    name: 'maintenance-cleanup',
    displayName: 'Scheduled Maintenance Cleanup',
    cronExpression: '0 4 * * *',
    queueName: 'low',
    jobName: 'maintenance.cleanup-expired',
    jobData: {},
    enabled: true,
    description: 'Cleans up expired temp files, old audit logs, and revoked refresh tokens',
  },
  {
    name: 'event-notifications',
    displayName: 'Event Calendar Notifications',
    cronExpression: '0 0 * * *',
    queueName: 'event-calendar',
    jobName: 'event-calendar.process-notifications',
    jobData: {},
    enabled: true,
    description: 'Sends upcoming event reminder notifications to users',
  },
  {
    name: 'dlq-alert',
    displayName: 'Dead Letter Queue Alert',
    cronExpression: '0 */6 * * *',
    queueName: 'low',
    jobName: 'maintenance.alert-dlq',
    jobData: {},
    enabled: true,
    description: 'Checks for accumulated failed jobs and alerts admins if DLQ size exceeds threshold',
  },
];

const queueSettings = [
  { key: 'queue.lifecycle.verification_grace_days', value: 7, type: 'number', group: 'queue', isPublic: false, description: 'Days after registration to verify email before deactivation' },
  { key: 'queue.lifecycle.inactivity_threshold_days', value: 180, type: 'number', group: 'queue', isPublic: false, description: 'Days without login before account deactivation' },
  { key: 'queue.maintenance.audit_log_retention_days', value: 90, type: 'number', group: 'queue', isPublic: false, description: 'Days to retain audit log entries before purging' },
  { key: 'queue.maintenance.temp_file_ttl_seconds', value: 3600, type: 'number', group: 'queue', isPublic: false, description: 'Lifetime in seconds for temporary export files' },
  { key: 'queue.report.recipients', value: [], type: 'json', group: 'queue', isPublic: false, description: 'Email addresses for nightly report delivery (empty = no email)' },
  { key: 'queue.report.retention_days', value: 90, type: 'number', group: 'queue', isPublic: false, description: 'Days to keep generated report records' },
];

export async function seed09Queue() {
  // Seed queue permissions
  for (const perm of queuePermissions) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { description: perm.description },
      create: perm,
    });
  }

  // Assign queue permissions to SUPER_ADMIN and ADMIN roles
  const adminRoles = await prisma.role.findMany({
    where: { code: { in: ['SUPER_ADMIN', 'ADMIN'] } },
  });
  const queuePerms = await prisma.permission.findMany({
    where: { code: { in: ['queue.read', 'queue.manage'] } },
  });
  for (const role of adminRoles) {
    for (const perm of queuePerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  // Seed default scheduled jobs
  for (const job of defaultScheduledJobs) {
    await prisma.scheduledJob.upsert({
      where: { name: job.name },
      update: { displayName: job.displayName, description: job.description },
      create: job,
    });
  }

  // Seed queue settings
  for (const s of queueSettings) {
    await (prisma as any).setting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: { key: s.key, value: s.value, type: s.type, group: s.group, isPublic: s.isPublic },
    });
  }

  console.log('Queue permissions, scheduled jobs, and settings seeded.');
}
