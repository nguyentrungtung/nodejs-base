#!/usr/bin/env bash
set -e

MODULE_NAME="${1:?Usage: ./module.sh <module-name>}"

# Derive naming variants
KEBAB=$(echo "$MODULE_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9]/-/g')
PASCAL=$(echo "$KEBAB" | sed 's/-\([a-z]\)/\U\1/g;s/^\([a-z]\)/\U\1/')
SNAKE=$(echo "$KEBAB" | tr '-' '_')
CAMEL=$(echo "$PASCAL" | sed 's/^\([A-Z]\)/\l\1/')

DEST="src/modules/$KEBAB"

mkdir -p "$DEST"

# Create each file from inline templates
cat > "$DEST/$KEBAB.types.ts" << EOF
export type ${PASCAL}Summary = {
  id: string;
  createdAt: Date;
};
EOF

cat > "$DEST/$KEBAB.schema.ts" << EOF
import { z } from 'zod';

export const create${PASCAL}Schema = z.object({});
export type Create${PASCAL}Dto = z.infer<typeof create${PASCAL}Schema>;
EOF

cat > "$DEST/$KEBAB.repository.ts" << EOF
import { prisma } from '@common/db/prisma';
import { ${PASCAL}Summary } from './${KEBAB}.types';

export async function findById(id: string): Promise<${PASCAL}Summary | null> {
  // TODO: implement
  return null;
}
EOF

cat > "$DEST/$KEBAB.service.ts" << EOF
import * as ${CAMEL}Repo from './${KEBAB}.repository';

export async function get${PASCAL}ById(id: string) {
  return ${CAMEL}Repo.findById(id);
}
EOF

cat > "$DEST/$KEBAB.controller.ts" << EOF
import { Request, Response } from 'express';
import * as ${CAMEL}Service from './${KEBAB}.service';
import { success } from '@common/utils/response.util';

export async function get${PASCAL}(req: Request, res: Response) {
  const result = await ${CAMEL}Service.get${PASCAL}ById(req.params.id);
  res.json(success(result));
}
EOF

cat > "$DEST/$KEBAB.routes.ts" << EOF
import { Router } from 'express';
import * as ${CAMEL}Controller from './${KEBAB}.controller';

export const ${CAMEL}Router = Router();

${CAMEL}Router.get('/:id', ${CAMEL}Controller.get${PASCAL});
EOF

cat > "$DEST/index.ts" << EOF
export { get${PASCAL}ById } from './${KEBAB}.service';
EOF

echo "✔ Module '$KEBAB' scaffolded at backend/$DEST/"
