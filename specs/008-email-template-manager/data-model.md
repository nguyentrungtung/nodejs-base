# Data Model: Email Template Manager

**Branch**: `008-email-template-manager` | **Date**: 2026-07-01

---

## Entity Overview

```
tbl_email_template_categories
        │
        │ 1:N
        ▼
tbl_email_templates ──── 1:N ──── tbl_email_template_params
```

---

## 1. `tbl_email_template_categories`

Stores template categories. System categories (`is_system = true`) cannot be deleted.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `UUID` | PK, default gen_random_uuid() | |
| `name` | `VARCHAR(100)` | NOT NULL, UNIQUE | e.g. "Email Hệ Thống" |
| `slug` | `VARCHAR(100)` | NOT NULL, UNIQUE | auto-generated from name |
| `description` | `TEXT` | nullable | |
| `is_system` | `BOOLEAN` | NOT NULL, default false | system categories cannot be deleted |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |

**Indexes**: `idx_email_template_categories_slug` on `slug`

**Seeded defaults** (is_system = true):
- `system` — "Email Hệ Thống" (password reset, verification)
- `marketing` — "Email Marketing" (campaigns, promotions)
- `notification` — "Email Thông Báo" (event alerts, reminders)
- `transactional` — "Email Giao Dịch" (order confirm, invoice, salary)

**Prisma model**:
```prisma
model EmailTemplateCategory {
  id          String          @id @default(uuid())
  name        String          @unique @db.VarChar(100)
  slug        String          @unique @db.VarChar(100)
  description String?
  isSystem    Boolean         @default(false) @map("is_system")
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  templates   EmailTemplate[]

  @@map("tbl_email_template_categories")
}
```

---

## 2. `tbl_email_templates`

The main entity. Stores the template name, subject, body HTML, layout, and metadata.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `UUID` | PK, default gen_random_uuid() | |
| `name` | `VARCHAR(200)` | NOT NULL, UNIQUE | human-readable name |
| `slug` | `VARCHAR(200)` | NOT NULL, UNIQUE | auto-generated, used for programmatic lookup |
| `category_id` | `UUID` | Logical Link → tbl_email_template_categories (relationMode = 'prisma'), NOT NULL | |
| `subject` | `VARCHAR(500)` | NOT NULL | may contain `{{param}}` tokens |
| `body_html` | `TEXT` | NOT NULL | full HTML, may contain `{{param}}` tokens and inline images |
| `layout_type` | `VARCHAR(20)` | NOT NULL, default 'container' | `full` \| `container` |
| `is_active` | `BOOLEAN` | NOT NULL, default true | soft enable/disable without deletion |
| `created_by` | `UUID` | Logical Link → tbl_users (relationMode = 'prisma'), nullable | |
| `updated_by` | `UUID` | Logical Link → tbl_users (relationMode = 'prisma'), nullable | |
| `deleted_at` | `TIMESTAMPTZ` | nullable | soft delete |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |

**Indexes**:
- `idx_email_templates_slug` on `slug`
- `idx_email_templates_category_id` on `category_id`
- `idx_email_templates_is_active` on `is_active`
- `idx_email_templates_deleted_at` on `deleted_at` (for soft-delete filter)

**Validation rules**:
- `name`: 2–200 characters, trimmed
- `slug`: auto-derived from name via `toSlug()` utility; unique suffix appended if collision
- `subject`: 1–500 characters
- `body_html`: max 500 KB
- `layout_type`: must be `full` or `container`

**Prisma model**:
```prisma
model EmailTemplate {
  id         String                  @id @default(uuid())
  name       String                  @unique @db.VarChar(200)
  slug       String                  @unique @db.VarChar(200)
  categoryId String                  @map("category_id")
  subject    String                  @db.VarChar(500)
  bodyHtml   String                  @map("body_html") @db.Text
  layoutType String                  @default("container") @map("layout_type") @db.VarChar(20)
  isActive   Boolean                 @default(true) @map("is_active")
  createdBy  String?                 @map("created_by")
  updatedBy  String?                 @map("updated_by")
  deletedAt  DateTime?               @map("deleted_at")
  createdAt  DateTime                @default(now()) @map("created_at")
  updatedAt  DateTime                @updatedAt @map("updated_at")

  category   EmailTemplateCategory   @relation(fields: [categoryId], references: [id])
  params     EmailTemplateParam[]

  @@map("tbl_email_templates")
}
```

---

## 3. `tbl_email_template_params`

Documents each detected `{{param_name}}` within a template. Auto-synced on template save.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `UUID` | PK, default gen_random_uuid() | |
| `template_id` | `UUID` | Logical Link → tbl_email_templates (relationMode = 'prisma'), NOT NULL | |
| `param_key` | `VARCHAR(100)` | NOT NULL | e.g. `full_name`, `salary_amount` |
| `label` | `VARCHAR(200)` | NOT NULL | e.g. "Họ và tên" |
| `description` | `TEXT` | nullable | "The recipient's full name" |
| `example_value` | `VARCHAR(500)` | nullable | "Nguyễn Văn A" |
| `sort_order` | `INT` | NOT NULL, default 0 | controls display order in UI |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default NOW() | |

**Unique constraint**: `(template_id, param_key)` — same param key cannot appear twice per template.

**Indexes**:
- `idx_email_template_params_template_id` on `template_id`
- Unique index on `(template_id, param_key)`

**Prisma model**:
```prisma
model EmailTemplateParam {
  id           String        @id @default(uuid())
  templateId   String        @map("template_id")
  paramKey     String        @map("param_key") @db.VarChar(100)
  label        String        @db.VarChar(200)
  description  String?       @db.Text
  exampleValue String?       @map("example_value") @db.VarChar(500)
  sortOrder    Int           @default(0) @map("sort_order")
  createdAt    DateTime      @default(now()) @map("created_at")
  updatedAt    DateTime      @updatedAt @map("updated_at")

  template     EmailTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)

  @@unique([templateId, paramKey])
  @@map("tbl_email_template_params")
}
```

---

## 4. Migration

Migration name: `add_email_template_module`

Creates tables in order:
1. `tbl_email_template_categories`
2. `tbl_email_templates` (depends on categories)
3. `tbl_email_template_params` (depends on templates)

---

## 5. Seeder

Seeder: `prisma/seeds/06_email_template_categories.ts`

Seeds 4 system categories (idempotent upsert on `slug`).

---

## 6. Permission Seeds

Added to migration or seeder:
```sql
INSERT INTO tbl_permissions (code, module, description) VALUES
  ('email-template.create',  'email-template', 'Create email templates'),
  ('email-template.read',    'email-template', 'View email templates and preview'),
  ('email-template.update',  'email-template', 'Edit email templates'),
  ('email-template.delete',  'email-template', 'Delete email templates'),
  ('email-template.manage',  'email-template', 'Manage email template categories')
ON CONFLICT (code) DO NOTHING;
```

---

## 7. Domain Events (added to `common/events/domain-events.ts`)

```ts
'email-template.created': { templateId: string; slug: string };
'email-template.updated': { templateId: string; slug: string };
'email-template.deleted': { templateId: string; slug: string };
```
