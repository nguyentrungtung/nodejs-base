# Data Model: Node.js Modular Base Codebase

**Feature**: `001-nodejs-modular-base` | **Date**: 2026-06-16

Full Prisma schema for all 13 entities. All tables use `tbl_` prefix, UUID v4 primary keys, `snake_case` column names, soft-delete via `deleted_at`, and mandatory audit columns (`created_at`, `updated_at`, `created_by`, `updated_by`).

---

## Entity Relationship Overview

```
tbl_users ──< tbl_user_roles >── tbl_roles ──< tbl_role_permissions >── tbl_permissions
tbl_users ──< tbl_refresh_tokens
tbl_users ──< tbl_password_resets
tbl_users ──< tbl_email_verifications
tbl_users ──< tbl_files (as uploader)
tbl_users ──< tbl_audit_logs (as actor)
tbl_users ──< tbl_notifications
tbl_users ──< tbl_notification_preferences
tbl_settings (standalone key-value)
```

---

## Prisma Schema

```prisma
// prisma/schema.prisma
// Generated from data-model.md — do NOT edit migration files directly

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─────────────────────────────────────────────────────────
// USER
// ─────────────────────────────────────────────────────────

model User {
  id            String    @id @default(uuid()) @map("id")
  email         String    @unique @map("email")
  passwordHash  String    @map("password_hash")
  firstName     String    @map("first_name")
  lastName      String    @map("last_name")
  displayName   String?   @map("display_name")
  avatarFileId  String?   @map("avatar_file_id")
  locale        String    @default("en") @map("locale")
  timezone      String    @default("UTC") @map("timezone")
  status        String    @default("active") @map("status") // active | suspended | banned
  emailVerified Boolean   @default(false) @map("email_verified")
  lastLoginAt   DateTime? @map("last_login_at") @db.Timestamptz
  deletedAt     DateTime? @map("deleted_at") @db.Timestamptz
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt     DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  createdBy     String?   @map("created_by")
  updatedBy     String?   @map("updated_by")

  // relations
  userRoles            UserRole[]
  refreshTokens        RefreshToken[]
  passwordResets       PasswordReset[]
  emailVerifications   EmailVerification[]
  uploadedFiles        File[]
  auditLogs            AuditLog[]
  notifications        Notification[]
  notificationPrefs    NotificationPreference[]
  avatarFile           File?   @relation("UserAvatar", fields: [avatarFileId], references: [id])

  @@index([email])
  @@index([status])
  @@index([deletedAt])
  @@map("tbl_users")
}

// ─────────────────────────────────────────────────────────
// ROLES & PERMISSIONS (RBAC)
// ─────────────────────────────────────────────────────────

model Role {
  id          String   @id @default(uuid()) @map("id")
  code        String   @unique @map("code")        // e.g. ADMIN, HR_MANAGER
  name        String   @map("name")
  description String?  @map("description")
  isSystem    Boolean  @default(false) @map("is_system")  // system roles cannot be deleted
  deletedAt   DateTime? @map("deleted_at") @db.Timestamptz
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz
  createdBy   String?  @map("created_by")
  updatedBy   String?  @map("updated_by")

  // relations
  rolePermissions RolePermission[]
  userRoles       UserRole[]

  @@index([code])
  @@map("tbl_roles")
}

model Permission {
  id          String   @id @default(uuid()) @map("id")
  code        String   @unique @map("code")    // e.g. employee.view.all
  module      String   @map("module")          // e.g. employee (for grouping)
  description String?  @map("description")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz

  // relations
  rolePermissions RolePermission[]

  @@index([module])
  @@map("tbl_permissions")
}

model RolePermission {
  roleId       String @map("role_id")
  permissionId String @map("permission_id")

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@index([roleId])
  @@index([permissionId])
  @@map("tbl_role_permissions")
}

model UserRole {
  userId     String   @map("user_id")
  roleId     String   @map("role_id")
  assignedAt DateTime @default(now()) @map("assigned_at") @db.Timestamptz
  assignedBy String?  @map("assigned_by")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  role Role @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@id([userId, roleId])
  @@index([userId])
  @@index([roleId])
  @@map("tbl_user_roles")
}

// ─────────────────────────────────────────────────────────
// AUTH TOKENS
// ─────────────────────────────────────────────────────────

model RefreshToken {
  id          String    @id @default(uuid()) @map("id")
  userId      String    @map("user_id")
  tokenHash   String    @unique @map("token_hash")  // SHA-256 of the actual token
  deviceInfo  String?   @map("device_info")
  ipAddress   String?   @map("ip_address")
  expiresAt   DateTime  @map("expires_at") @db.Timestamptz
  revokedAt   DateTime? @map("revoked_at") @db.Timestamptz
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
  @@index([expiresAt])
  @@map("tbl_refresh_tokens")
}

model PasswordReset {
  id        String    @id @default(uuid()) @map("id")
  userId    String    @map("user_id")
  tokenHash String    @unique @map("token_hash")
  expiresAt DateTime  @map("expires_at") @db.Timestamptz
  usedAt    DateTime? @map("used_at") @db.Timestamptz
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
  @@map("tbl_password_resets")
}

model EmailVerification {
  id         String    @id @default(uuid()) @map("id")
  userId     String    @map("user_id")
  tokenHash  String    @unique @map("token_hash")
  expiresAt  DateTime  @map("expires_at") @db.Timestamptz
  verifiedAt DateTime? @map("verified_at") @db.Timestamptz
  createdAt  DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
  @@map("tbl_email_verifications")
}

// ─────────────────────────────────────────────────────────
// DYNAMIC SETTINGS
// ─────────────────────────────────────────────────────────

model Setting {
  id          String   @id @default(uuid()) @map("id")
  key         String   @unique @map("key")        // e.g. app.locale.default
  value       Json     @map("value")              // JSONB — any type
  type        String   @map("type")               // string | number | boolean | array | object
  group       String   @map("group")              // e.g. app, smtp, feature
  isPublic    Boolean  @default(false) @map("is_public")
  description String?  @map("description")
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz
  updatedBy   String?  @map("updated_by")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz

  @@index([group])
  @@index([isPublic])
  @@map("tbl_settings")
}

// ─────────────────────────────────────────────────────────
// FILE STORAGE
// ─────────────────────────────────────────────────────────

model File {
  id           String    @id @default(uuid()) @map("id")
  originalName String    @map("original_name")
  storagePath  String    @map("storage_path")     // provider-relative path (key in S3, path on disk)
  publicUrl    String?   @map("public_url")        // pre-signed or CDN URL
  mimeType     String    @map("mime_type")
  sizeBytes    Int       @map("size_bytes")
  provider     String    @map("provider")          // local | s3 | gcs
  uploadedBy   String    @map("uploaded_by")
  deletedAt    DateTime? @map("deleted_at") @db.Timestamptz
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  uploader  User    @relation(fields: [uploadedBy], references: [id])
  avatarFor User[]  @relation("UserAvatar")

  @@index([uploadedBy])
  @@index([mimeType])
  @@map("tbl_files")
}

// ─────────────────────────────────────────────────────────
// AUDIT LOG
// ─────────────────────────────────────────────────────────

model AuditLog {
  id          String   @id @default(uuid()) @map("id")
  actorId     String?  @map("actor_id")     // null for system actions or failed login
  actorEmail  String?  @map("actor_email")  // denormalized: email at time of action
  action      String   @map("action")       // e.g. user.create, role.update, auth.login_failed
  entityType  String?  @map("entity_type")  // e.g. User, Role, Permission
  entityId    String?  @map("entity_id")
  before      Json?    @map("before")       // JSONB snapshot before mutation
  after       Json?    @map("after")        // JSONB snapshot after mutation
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  correlationId String? @map("correlation_id")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz

  actor User? @relation(fields: [actorId], references: [id], onDelete: SetNull)

  // Immutable: no updatedAt, no deletedAt
  @@index([actorId])
  @@index([entityType, entityId])
  @@index([action])
  @@index([createdAt])
  @@map("tbl_audit_logs")
}

// ─────────────────────────────────────────────────────────
// NOTIFICATIONS
// ─────────────────────────────────────────────────────────

model Notification {
  id        String    @id @default(uuid()) @map("id")
  userId    String    @map("user_id")
  type      String    @map("type")       // e.g. order.created, role.assigned
  title     String    @map("title")
  body      String    @map("body")
  payload   Json?     @map("payload")   // extra data for deep-linking
  channel   String    @map("channel")   // inapp | email | push | sms
  readAt    DateTime? @map("read_at") @db.Timestamptz
  sentAt    DateTime? @map("sent_at") @db.Timestamptz
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([readAt])
  @@index([createdAt])
  @@map("tbl_notifications")
}

model NotificationPreference {
  id      String  @id @default(uuid()) @map("id")
  userId  String  @map("user_id")
  channel String  @map("channel")   // inapp | email | push | sms
  type    String  @map("type")      // notification type (or "*" for all)
  enabled Boolean @default(true) @map("enabled")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, channel, type])
  @@index([userId])
  @@map("tbl_notification_preferences")
}
```

---

## Seed Data Schema (Reference)

### Default Permissions (seeded by `01_permissions.ts`)

| Module | Permission Codes |
|--------|-----------------|
| user | `user.view.me`, `user.view.all`, `user.update.me`, `user.update.all`, `user.delete` |
| role | `role.view`, `role.create`, `role.update`, `role.delete` |
| permission | `permission.view` |
| settings | `settings.view`, `settings.manage` |
| storage | `storage.upload`, `storage.view` |
| audit | `audit.view` |
| notification | `notification.view`, `notification.manage` |

### Default Roles (seeded by `02_roles.ts`)

| Code | Name | is_system | Permissions |
|------|------|-----------|-------------|
| SUPER_ADMIN | Super Administrator | true | ALL permissions |
| ADMIN | Administrator | true | All except `user.delete` |
| USER | Regular User | true | `user.view.me`, `user.update.me`, `storage.upload`, `storage.view`, `notification.view` |

### Default Admin User (seeded by `04_admin-user.ts`)

| Field | Value |
|-------|-------|
| email | `admin@example.com` |
| password | `Admin@123` (bcrypt hash, cost 12) |
| firstName | Admin |
| lastName | System |
| role | SUPER_ADMIN |
| emailVerified | true |
| status | active |

### Default Settings (seeded by `05_settings.ts`)

| key | value | group | isPublic |
|-----|-------|-------|----------|
| `app.locale.default` | `"en"` | app | true |
| `app.locale.available` | `["en","vi"]` | app | true |
| `app.theme.default` | `"light"` | app | true |
| `app.pagination.default` | `20` | app | true |
| `app.name` | `"MyApp"` | app | true |
| `feature.maintenance_mode` | `false` | feature | false |
| `smtp.host` | `"mailpit"` | smtp | false |
| `smtp.port` | `1025` | smtp | false |
| `smtp.from` | `"noreply@example.com"` | smtp | false |

### Sample Data (seeded by `06_sample-data.ts` — dev/test only)

- 10 demo users with mixed roles (ADMIN x2, USER x8)
- 5 sample notifications per demo user
- 20 sample audit log entries covering login, profile update, role assignment
- 3 sample uploaded files (metadata only — pointing to placeholder paths)

---

## State Transitions

### User Status
```
active → suspended (by admin)
active → banned (by admin)
suspended → active (by admin — reinstate)
suspended → banned (by admin)
banned → active (by super_admin only — unban)
* → deleted_at set (soft delete — by super_admin)
```

### RefreshToken Lifecycle
```
created (on login)
→ rotated (on /auth/refresh: old deleted, new created)
→ revoked (revokedAt set: on logout or theft detection)
→ expired (expiresAt < NOW: rejected by middleware)
```

### Email Verification
```
created (on register)
→ verified (verifiedAt set: on /auth/verify-email)
→ expired (expiresAt < NOW: user must request new link)
```
