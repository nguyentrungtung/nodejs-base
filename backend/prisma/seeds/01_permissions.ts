import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const permissions = [
  { code: 'user.view.me', module: 'user', description: 'View own profile' },
  { code: 'user.view.all', module: 'user', description: 'View all users' },
  { code: 'user.update.me', module: 'user', description: 'Update own profile' },
  { code: 'user.update.all', module: 'user', description: 'Update any user' },
  { code: 'user.create', module: 'user', description: 'Create new users (admin)' },
  { code: 'user.delete', module: 'user', description: 'Delete users' },
  { code: 'role.view', module: 'role', description: 'View roles' },
  { code: 'role.create', module: 'role', description: 'Create roles' },
  { code: 'role.update', module: 'role', description: 'Update roles' },
  { code: 'role.delete', module: 'role', description: 'Delete roles' },
  { code: 'permission.view', module: 'permission', description: 'View permissions' },
  { code: 'settings.view', module: 'settings', description: 'View settings' },
  { code: 'settings.manage', module: 'settings', description: 'Manage settings' },
  { code: 'storage.upload', module: 'storage', description: 'Upload files' },
  { code: 'storage.view', module: 'storage', description: 'View files' },
  { code: 'storage.list', module: 'storage', description: 'List files and folders' },
  { code: 'storage.manage', module: 'storage', description: 'Manage files and folders (rename, delete, move)' },
  { code: 'user.export', module: 'user', description: 'Export user list to Excel' },
  { code: 'audit.view', module: 'audit', description: 'View audit logs' },
  { code: 'notification.view', module: 'notification', description: 'View notifications' },
  { code: 'notification.manage', module: 'notification', description: 'Manage notifications' },
  { code: 'maintenance.bypass', module: 'system', description: 'Bypass maintenance mode' },
  { code: 'queue.read', module: 'queue', description: 'View queue stats, job details, scheduled jobs, reports' },
  { code: 'queue.manage', module: 'queue', description: 'Retry/remove jobs, drain queues, update schedules, trigger jobs' },
  { code: 'analytics.view', module: 'analytics', description: 'View dashboard charts and analytics reports' },
  { code: 'analytics.export', module: 'analytics', description: 'Export analytics reports to Excel' },
];

export async function seed01Permissions() {
  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: perm,
    });
  }
  console.log(`✔ 01_permissions — ${permissions.length} permissions seeded`);
}

export { prisma };
