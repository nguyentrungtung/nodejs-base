# Skill: Scaffold Module — Node.js Express + Prisma

> **Location**: `.specify/skills/scaffold-module.md`
> **Trigger**: When user says "tạo module [name]", "create module [name]", "scaffold [name]", or when `plan.md` lists a new module to create.
> **Purpose**: Deterministic module generation. AI agent follows this recipe exactly — no improvisation on boilerplate.

---

## Step 0 — Derive naming conventions

Given a module name (e.g. `order-item`), compute ALL naming variants:

| Variant      | Rule                           | Example          |
|--------------|--------------------------------|------------------|
| `KEBAB`      | as given                       | `order-item`     |
| `SNAKE`      | hyphens → underscores          | `order_item`     |
| `PASCAL`     | capitalize each word, join     | `OrderItem`      |
| `CAMEL`      | like Pascal but first lowercase| `orderItem`      |

Apply these consistently to every file, class, variable, route, and table name below.

---

## Step 1 — Create the module files

Create all files in **this exact order**. Copy the template, replace ALL placeholders (`{{KEBAB}}`, `{{SNAKE}}`, `{{PASCAL}}`, `{{CAMEL}}`).

### 1.1 — `src/modules/{{KEBAB}}/{{KEBAB}}.types.ts`
```typescript
export interface {{PASCAL}} {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  // TODO: add domain fields here — agent fills from plan.md
}

export interface I{{PASCAL}}Repository {
  findById(id: string): Promise<{{PASCAL}} | null>;
  findMany(params: { skip: number; take: number }): Promise<{{PASCAL}}[]>;
  count(): Promise<number>;
  create(data: Omit<{{PASCAL}}, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): Promise<{{PASCAL}}>;
  update(id: string, data: Partial<{{PASCAL}}>): Promise<{{PASCAL}}>;
  softDelete(id: string): Promise<void>;
}
```

### 1.2 — `src/modules/{{KEBAB}}/{{KEBAB}}.schema.ts`
```typescript
import { z } from 'zod';

export const create{{PASCAL}}Schema = z.object({
  // TODO: add fields from plan.md / spec.md
});
export type Create{{PASCAL}}Input = z.infer<typeof create{{PASCAL}}Schema>;

export const update{{PASCAL}}Schema = create{{PASCAL}}Schema.partial();
export type Update{{PASCAL}}Input = z.infer<typeof update{{PASCAL}}Schema>;

export const list{{PASCAL}}QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
});
export type List{{PASCAL}}Query = z.infer<typeof list{{PASCAL}}QuerySchema>;
```

### 1.3 — `src/modules/{{KEBAB}}/{{KEBAB}}.repository.ts`
```typescript
import { prisma } from '../../common/db/prisma';
import type { {{PASCAL}}, I{{PASCAL}}Repository } from './{{KEBAB}}.types';

export class {{PASCAL}}Repository implements I{{PASCAL}}Repository {
  async findById(id: string): Promise<{{PASCAL}} | null> {
    return prisma.{{CAMEL}}.findFirst({ where: { id, deletedAt: null } }) as Promise<{{PASCAL}} | null>;
  }

  async findMany({ skip, take }: { skip: number; take: number }): Promise<{{PASCAL}}[]> {
    return prisma.{{CAMEL}}.findMany({
      where: { deletedAt: null },
      skip, take,
      orderBy: { createdAt: 'desc' },
    }) as Promise<{{PASCAL}}[]>;
  }

  async count(): Promise<number> {
    return prisma.{{CAMEL}}.count({ where: { deletedAt: null } });
  }

  async create(data: Omit<{{PASCAL}}, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): Promise<{{PASCAL}}> {
    return prisma.{{CAMEL}}.create({ data }) as Promise<{{PASCAL}}>;
  }

  async update(id: string, data: Partial<{{PASCAL}}>): Promise<{{PASCAL}}> {
    return prisma.{{CAMEL}}.update({ where: { id }, data }) as Promise<{{PASCAL}}>;
  }

  async softDelete(id: string): Promise<void> {
    await prisma.{{CAMEL}}.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}

export const {{CAMEL}}Repository = new {{PASCAL}}Repository();
```

### 1.4 — `src/modules/{{KEBAB}}/{{KEBAB}}.service.ts`
```typescript
import { NotFoundException } from '../../common/exception/not-found.exception';
import { eventBus } from '../../common/events/event-bus';
import type { I{{PASCAL}}Repository, {{PASCAL}} } from './{{KEBAB}}.types';
import { {{CAMEL}}Repository } from './{{KEBAB}}.repository';
import type { Create{{PASCAL}}Input, Update{{PASCAL}}Input, List{{PASCAL}}Query } from './{{KEBAB}}.schema';

export class {{PASCAL}}Service {
  constructor(private readonly repo: I{{PASCAL}}Repository = {{CAMEL}}Repository) {}

  async getById(id: string): Promise<{{PASCAL}}> {
    const entity = await this.repo.findById(id);
    if (!entity) throw new NotFoundException(`{{PASCAL}} ${id} not found`, '{{SNAKE}}_NOT_FOUND');
    return entity;
  }

  async list(query: List{{PASCAL}}Query): Promise<{ items: {{PASCAL}}[]; total: number }> {
    const skip = (query.page - 1) * query.size;
    const [items, total] = await Promise.all([
      this.repo.findMany({ skip, take: query.size }),
      this.repo.count(),
    ]);
    return { items, total };
  }

  async create(input: Create{{PASCAL}}Input): Promise<{{PASCAL}}> {
    const created = await this.repo.create(input as any);
    eventBus.emit('{{PASCAL}}Created', { id: created.id });
    return created;
  }

  async update(id: string, input: Update{{PASCAL}}Input): Promise<{{PASCAL}}> {
    await this.getById(id);
    const updated = await this.repo.update(id, input as any);
    eventBus.emit('{{PASCAL}}Updated', { id });
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.getById(id);
    await this.repo.softDelete(id);
    eventBus.emit('{{PASCAL}}Deleted', { id });
  }
}

export const {{CAMEL}}Service = new {{PASCAL}}Service();
```

### 1.5 — `src/modules/{{KEBAB}}/{{KEBAB}}.controller.ts`
```typescript
import type { Request, Response, NextFunction } from 'express';
import { success } from '../../common/utils/response.util';
import { {{CAMEL}}Service } from './{{KEBAB}}.service';

export class {{PASCAL}}Controller {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { items, total } = await {{CAMEL}}Service.list(req.query as any);
      res.json(success(items, { page: Number(req.query.page) || 1, size: Number(req.query.size) || 20, total }));
    } catch (err) { next(err); }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const entity = await {{CAMEL}}Service.getById(req.params.id);
      res.json(success(entity));
    } catch (err) { next(err); }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const entity = await {{CAMEL}}Service.create(req.body);
      res.status(201).json(success(entity));
    } catch (err) { next(err); }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const entity = await {{CAMEL}}Service.update(req.params.id, req.body);
      res.json(success(entity));
    } catch (err) { next(err); }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await {{CAMEL}}Service.delete(req.params.id);
      res.status(204).send();
    } catch (err) { next(err); }
  }
}

export const {{CAMEL}}Controller = new {{PASCAL}}Controller();
```

### 1.6 — `src/modules/{{KEBAB}}/{{KEBAB}}.routes.ts`
```typescript
import { Router } from 'express';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/require-permission.middleware';
import { validate } from '../../common/middleware/validate.middleware';
import { {{CAMEL}}Controller } from './{{KEBAB}}.controller';
import { create{{PASCAL}}Schema, update{{PASCAL}}Schema, list{{PASCAL}}QuerySchema } from './{{KEBAB}}.schema';

const router = Router();

router.get('/',    requireAuth, requirePermission('{{SNAKE}}.read'),   validate({ query: list{{PASCAL}}QuerySchema }), (req, res, next) => {{CAMEL}}Controller.list(req, res, next));
router.get('/:id', requireAuth, requirePermission('{{SNAKE}}.read'),                                                   (req, res, next) => {{CAMEL}}Controller.getById(req, res, next));
router.post('/',   requireAuth, requirePermission('{{SNAKE}}.create'), validate({ body: create{{PASCAL}}Schema }),      (req, res, next) => {{CAMEL}}Controller.create(req, res, next));
router.patch('/:id', requireAuth, requirePermission('{{SNAKE}}.update'), validate({ body: update{{PASCAL}}Schema }),    (req, res, next) => {{CAMEL}}Controller.update(req, res, next));
router.delete('/:id', requireAuth, requirePermission('{{SNAKE}}.delete'),                                              (req, res, next) => {{CAMEL}}Controller.delete(req, res, next));

export const {{CAMEL}}Routes = router;
```

### 1.7 — `src/modules/{{KEBAB}}/{{KEBAB}}.events.ts`
```typescript
import { eventBus } from '../../common/events/event-bus';

export interface {{PASCAL}}CreatedEvent { id: string; }
export interface {{PASCAL}}UpdatedEvent { id: string; }
export interface {{PASCAL}}DeletedEvent { id: string; }

export function register{{PASCAL}}Listeners(): void {
  // Subscribe to events from OTHER modules here.
  // Example: eventBus.on('UserDeleted', async ({ userId }) => { ... });
}
```

### 1.8 — `src/modules/{{KEBAB}}/index.ts`
```typescript
export { {{CAMEL}}Routes } from './{{KEBAB}}.routes';
export { {{CAMEL}}Service, {{PASCAL}}Service } from './{{KEBAB}}.service';
export type { {{PASCAL}} } from './{{KEBAB}}.types';
export { register{{PASCAL}}Listeners } from './{{KEBAB}}.events';
```

---

## Step 2 — Create test stubs

### 2.1 — `tests/unit/{{KEBAB}}/{{KEBAB}}.service.test.ts`
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { {{PASCAL}}Service } from '../../../src/modules/{{KEBAB}}/{{KEBAB}}.service';
import type { I{{PASCAL}}Repository, {{PASCAL}} } from '../../../src/modules/{{KEBAB}}/{{KEBAB}}.types';
import { NotFoundException } from '../../../src/common/exception/not-found.exception';

const make{{PASCAL}} = (overrides: Partial<{{PASCAL}}> = {}): {{PASCAL}} => ({
  id: 'test-id-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  ...overrides,
});

describe('{{PASCAL}}Service', () => {
  let repo: I{{PASCAL}}Repository;
  let service: {{PASCAL}}Service;

  beforeEach(() => {
    repo = {
      findById: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      softDelete: vi.fn(),
    };
    service = new {{PASCAL}}Service(repo);
  });

  describe('getById', () => {
    it('returns entity when found', async () => {
      (repo.findById as ReturnType<typeof vi.fn>).mockResolvedValue(make{{PASCAL}}());
      const result = await service.getById('test-id-1');
      expect(result.id).toBe('test-id-1');
    });

    it('throws NotFoundException when not found', async () => {
      (repo.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      await expect(service.getById('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // TODO: add list, create, update, delete tests
});
```

### 2.2 — `tests/integration/{{KEBAB}}/{{KEBAB}}.routes.test.ts`
```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../../../src/app';
import { prisma } from '../../../src/common/db/prisma';

describe('{{PASCAL}} API', () => {
  let authToken = '';

  beforeAll(async () => {
    // TODO: login and get token
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('GET /api/v1/{{KEBAB}}', () => {
    it('returns paginated list', async () => {
      const res = await request(app)
        .get('/api/v1/{{KEBAB}}')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.meta).toMatchObject({ page: 1, size: 20 });
    });
  });

  // TODO: POST 201, GET /:id, PATCH, DELETE 204
});
```

---

## Step 3 — Register the module

### 3.1 — Add Prisma model to `prisma/schema.prisma`
```prisma
model {{PASCAL}} {
  id        String   @id @default(uuid())
  // TODO: add fields from plan.md
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt       @map("updated_at")
  deletedAt DateTime?                 @map("deleted_at")

  @@map("tbl_{{SNAKE}}s")
}
```

### 3.2 — Register router in `src/app.ts`
```typescript
import { {{CAMEL}}Routes } from './modules/{{KEBAB}}';
// inside app setup:
app.use('/api/v1/{{KEBAB}}', {{CAMEL}}Routes);
```

### 3.3 — Register event listeners in `src/server.ts` (if any)
```typescript
import { register{{PASCAL}}Listeners } from './modules/{{KEBAB}}';
register{{PASCAL}}Listeners();
```

---

## Step 4 — Generate migration

Run `npx prisma migrate dev --name create_tbl_{{SNAKE}}s` and verify the generated SQL.

---

## Step 5 — Seed permissions

Add to the appropriate seeder file:
```typescript
await prisma.permission.createMany({
  data: [
    { code: '{{SNAKE}}.create', name: 'Create {{PASCAL}}' },
    { code: '{{SNAKE}}.read',   name: 'Read {{PASCAL}}' },
    { code: '{{SNAKE}}.update', name: 'Update {{PASCAL}}' },
    { code: '{{SNAKE}}.delete', name: 'Delete {{PASCAL}}' },
  ],
  skipDuplicates: true,
});
```

---

## Step 6 — Verify (agent must complete ALL before marking done)

- [ ] All 8 module files created at correct paths.
- [ ] 2 test files created.
- [ ] Prisma model added and migration generated.
- [ ] Router registered in `src/app.ts`.
- [ ] Permissions seeded.
- [ ] `npm run lint` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm test -- {{KEBAB}}` runs and unit tests pass (at least getById happy + error path).
- [ ] Agent pastes test output as proof.

---

## Anti-patterns (agent must NOT do these)

- ❌ Invent a different file structure "because it's better".
- ❌ Skip the repository and call Prisma directly from service.
- ❌ Create one big file with controller + service + repository combined.
- ❌ Add extra libraries not in `constitution.md` without approval.
- ❌ Write `any` types without a justifying comment.
- ❌ Skip tests "because the module is simple".
- ❌ Use a different naming convention than specified in Step 0.
