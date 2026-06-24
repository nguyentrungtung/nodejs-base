import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const roles = [
  { code: 'SUPER_ADMIN', name: 'Super Administrator', isSystem: true },
  { code: 'ADMIN', name: 'Administrator', isSystem: true },
  { code: 'USER', name: 'Regular User', isSystem: true },
];

export async function seed02Roles() {
  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: {},
      create: role,
    });
  }
  console.log(`✔ 02_roles — ${roles.length} roles seeded`);
}
