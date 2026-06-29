import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const permissions = [
  {
    code: 'event.create',
    module: 'event',
    description: 'Create own calendar events',
  },
  {
    code: 'event.view.me',
    module: 'event',
    description: 'View own calendar events',
  },
  {
    code: 'event.update.me',
    module: 'event',
    description: 'Update/reschedule own events',
  },
  {
    code: 'event.delete.me',
    module: 'event',
    description: 'Soft-delete own events',
  },
  {
    code: 'event.notification.view',
    module: 'event',
    description: 'View own pending event notifications',
  },
  {
    code: 'event.notification.dismiss',
    module: 'event',
    description: 'Dismiss event notifications',
  },
  {
    code: 'event.notification_settings.manage',
    module: 'event',
    description: 'Manage notification advance settings',
  },
];

export async function seed07EventCalendar() {
  // Upsert all 7 event permissions
  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: perm,
    });
  }

  // Assign all 7 permissions to the USER role
  const userRole = await prisma.role.findUnique({ where: { code: 'USER' } });
  if (userRole) {
    for (const perm of permissions) {
      const permission = await prisma.permission.findUnique({
        where: { code: perm.code },
      });
      if (permission) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: userRole.id,
              permissionId: permission.id,
            },
          },
          update: {},
          create: {
            roleId: userRole.id,
            permissionId: permission.id,
          },
        });
      }
    }
  }

  console.log(
    `✔ 07_event_calendar — ${permissions.length} permissions seeded and assigned to USER role`,
  );
}
