import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaultSettings = [
  { key: 'email.protocol', value: 'smtp', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.provider', value: 'gmail', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.host', value: 'smtp.gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.port', value: 465, type: 'number', group: 'smtp', isPublic: false },
  { key: 'smtp.security', value: 'ssl', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.username', value: 'tungnt.mmo@gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.password', value: 'upqdmvvoybkdhsyw', type: 'string', group: 'smtp', isPublic: false },
  { key: 'smtp.from', value: 'tungnt.mmo@gmail.com', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.api_key', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.domain', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.region', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.access_key', value: '', type: 'string', group: 'smtp', isPublic: false },
  { key: 'email.secret_key', value: '', type: 'string', group: 'smtp', isPublic: false },
];

async function main() {
  for (const setting of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }
  
  // Clean up old connection_method
  await prisma.setting.deleteMany({
    where: { key: 'smtp.connection_method' }
  });
  console.log('Force updated settings!');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
