import { PrismaClient } from '@prisma/client';
import { seed01Permissions } from './seeds/01_permissions';
import { seed02Roles } from './seeds/02_roles';
import { seed03RolePermissions } from './seeds/03_role-permissions';
import { seed04AdminUser } from './seeds/04_admin-user';
import { seed05Settings } from './seeds/05_settings';
import { seed06SampleData } from './seeds/06_sample-data';
import { seed07EventCalendar } from './seeds/07_event_calendar';
import { seed08EmailTemplateCategories } from './seeds/08_email_template_categories';
import { seed09Queue } from './seeds/09_queue';
import { seedWebhook } from './seeds/10_webhook';
import { seed11Notification } from './seeds/11_notification';
import { seed12Security } from './seeds/12_security';

const prisma = new PrismaClient();

async function main() {
  await seed01Permissions();
  await seed02Roles();
  await seed03RolePermissions();
  await seed04AdminUser();
  await seed05Settings();
  await seed06SampleData();
  await seed07EventCalendar();
  await seed08EmailTemplateCategories();
  await seed09Queue();
  await seedWebhook();
  await seed11Notification();
  await seed12Security();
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
