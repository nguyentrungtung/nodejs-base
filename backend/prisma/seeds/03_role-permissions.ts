import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seed03RolePermissions() {
  // Fetch all permission IDs
  const allPerms = await prisma.permission.findMany();
  const permMap = Object.fromEntries(allPerms.map((p) => [p.code, p.id]));

  const assignments: Record<string, string[]> = {
    SUPER_ADMIN: allPerms.map((p) => p.code),
    ADMIN: allPerms.filter((p) => p.code !== 'user.delete').map((p) => p.code),
    USER: ['user.view.me', 'user.update.me', 'storage.upload', 'storage.view', 'notification.view'],
  };

  for (const [roleCode, permCodes] of Object.entries(assignments)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) continue;
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: permCodes.map((code) => ({ roleId: role.id, permissionId: permMap[code] })),
    });
  }
  console.log('✔ 03_role-permissions — permissions assigned to roles');
}
