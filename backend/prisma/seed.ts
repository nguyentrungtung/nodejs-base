import { PrismaClient } from '@prisma/client';
import { seed01Permissions } from './seeds/01_permissions';
import { seed02Roles } from './seeds/02_roles';
import { seed03RolePermissions } from './seeds/03_role-permissions';
import { seed04AdminUser } from './seeds/04_admin-user';
import { seed05Settings } from './seeds/05_settings';
import { seed06SampleData } from './seeds/06_sample-data';

const prisma = new PrismaClient();

async function main() {
  await seed01Permissions();
  await seed02Roles();
  await seed03RolePermissions();
  await seed04AdminUser();
  await seed05Settings();
  await seed06SampleData();
  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
