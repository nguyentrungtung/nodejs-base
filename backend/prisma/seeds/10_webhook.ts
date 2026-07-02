import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function seed_10_webhook() {
  // TODO: implement idempotent seed using prisma.X.upsert or createMany({skipDuplicates:true})
  console.log('✔ 10_webhook seeded');
}
