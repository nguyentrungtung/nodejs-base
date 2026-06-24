#!/usr/bin/env bash
set -e
NAME="${1:?Usage: ./migration.sh <verb_target>}"
cd "$(dirname "$0")/../.." # backend root
npx prisma migrate dev --name "$NAME"
echo "✔ Migration '$NAME' created"
