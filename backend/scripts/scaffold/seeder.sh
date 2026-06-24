#!/usr/bin/env bash
set -e
SEEDER_NAME="${1:?Usage: ./seeder.sh <NN_name>}"
DEST="prisma/seeds/${SEEDER_NAME}.ts"
cd "$(dirname "$0")/../.." # backend root

cat > "$DEST" << EOF
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function seed_${SEEDER_NAME//-/_}() {
  // TODO: implement idempotent seed using prisma.X.upsert or createMany({skipDuplicates:true})
  console.log('✔ ${SEEDER_NAME} seeded');
}
EOF

echo "✔ Seeder created at backend/$DEST"
