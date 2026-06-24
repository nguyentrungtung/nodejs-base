# Frontend Data Model: Enterprise SaaS UI

**Branch**: `002-frontend-ui-design` | **Date**: 2026-06-19

> This file defines TypeScript types for the frontend layer only.
> These types mirror the backend API response shapes — no new DB tables.

---

## Entity Types

### User

```typescript
// entities/user/user.types.ts

export type UserStatus = 'active' | 'suspended' | 'banned';

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;       // derived: firstName + ' ' + lastName
  username?: string;
  avatarUrl?: string;
  locale: string;
  timezone: string;
  status: UserStatus;
  emailVerified: boolean;
  roles: RoleSummary[];
  createdAt: string;         // ISO 8601
  updatedAt: string;
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  status: UserStatus;
  roles: RoleSummary[];
  createdAt: string;
}

export interface CreateUserDto {
  firstName: string;
  lastName: string;
  email: string;
  username?: string;
  temporaryPassword: string;
  roleId: string;
  status: UserStatus;        // default: 'active'
}

export interface UpdateUserDto {
  firstName?: string;
  lastName?: string;
  username?: string;
  roleId?: string;
  status?: UserStatus;
}
```

### Role & Permission

```typescript
// entities/role/role.types.ts

export interface Permission {
  id: string;
  code: string;              // e.g., 'user.create', 'role.update'
  module: string;            // e.g., 'user', 'role'
  action: string;            // e.g., 'create', 'update'
  description: string;
}

export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
  isSystem: boolean;         // system roles cannot be deleted
}

export interface Role extends RoleSummary {
  permissions: Permission[];
  userCount: number;
  createdAt: string;
}

export interface CreateRoleDto {
  code: string;
  name: string;
  description?: string;
  permissionIds: string[];
}

export interface UpdateRoleDto {
  name?: string;
  description?: string;
}

export interface AssignPermissionsDto {
  permissionIds: string[];
}
```

### Settings

```typescript
// entities/settings/settings.types.ts

export type SettingType = 'string' | 'number' | 'boolean' | 'json';

export interface Setting {
  key: string;
  value: unknown;            // typed by 'type' field
  type: SettingType;
  group: string;             // e.g., 'general', 'security', 'localization'
  isPublic: boolean;
  updatedAt: string;
}

export interface SettingGroup {
  group: string;
  settings: Setting[];
}

export interface NotificationPreference {
  eventKey: string;          // e.g., 'system.errors', 'user.registered'
  eventLabel: string;
  channels: {
    email: boolean;
    push: boolean;
    sms: boolean;
    inapp: boolean;
  };
}
```

### Email Configuration

```typescript
// entities/settings/settings.types.ts (additions — FR-UI-034–036)

export type ConnectionMethod = 'smtp' | 'sendgrid_api' | 'mailgun_api' | 'aws_ses';
export type SmtpSecurity = 'tls' | 'ssl' | 'none';

export interface EmailConfig {
  connectionMethod: ConnectionMethod;
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: SmtpSecurity;
  smtpUsername: string;
  smtpPassword: string;
  fromAddress: string;
}

export interface EmailTestResult {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}
```

```typescript
// entities/settings/settings.api.ts (additions)
useTestEmailConnection()
  // POST /api/v1/settings/email/test
  // body: { smtpHost, smtpPort, smtpSecurity, smtpUsername, smtpPassword }
  // returns EmailTestResult
  // no cache key — action mutation
```

Backend setting keys (group `email`, isPublic: false):

| Key | Type | Default |
|-----|------|---------|
| `email.connection_method` | string | `'smtp'` |
| `email.smtp.host` | string | `''` |
| `email.smtp.port` | number | `587` |
| `email.smtp.security` | string | `'tls'` |
| `email.smtp.username` | string | `''` |
| `email.smtp.password` | string | `''` |
| `email.from_address` | string | `''` |

---

### File & Folder (Media Library)

```typescript
// entities/file/file.types.ts

export type FileCategory = 'all' | 'image' | 'document';

export interface FileMeta {
  id: string;
  originalName: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType: string;
  sizeBytes: number;
  provider: string;
  uploadedBy: string;
  folderId: string | null;        // null = root (no folder)
  createdAt: string;              // ISO 8601
}

export interface FileFilterParams {
  page: number;
  size: number;
  search?: string;                // filter by originalName (partial match)
  category?: FileCategory;        // 'image' → MIME image/*; 'document' → rest
  folderId?: string | null;       // null = root files; undefined = all folders
  sort?: 'createdAt:desc' | 'createdAt:asc' | 'originalName:asc';
}

export interface UpdateFileDto {
  originalName?: string;          // rename
  folderId?: string | null;       // move (null = move to root)
}
```

```typescript
// entities/folder/folder.types.ts

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;        // null = root-level folder
  fileCount: number;
  hasChildren: boolean;           // true if folder has sub-folders (for expand indicator)
  depth: number;                  // 0 = root, 1 = first child, etc.
  createdAt: string;
}

// Ancestor breadcrumb item (returned by GET /api/v1/folders/:id/ancestors)
export interface FolderAncestor {
  id: string;
  name: string;
}

export interface CreateFolderDto {
  name: string;
  parentId?: string | null;       // omit or null = create at root level
}

export interface UpdateFolderDto {
  name: string;
}
```

```typescript
// TanStack Query cache key conventions for media
// ['files', params]        → paginated file list
// ['files', id]            → single file detail
// ['folders', parentId]           → folders by parent (null = root folders)
// ['folders', id, 'ancestors']   → ancestor chain for breadcrumb

// entities/file/file.api.ts — hook signatures
useFiles(params: FileFilterParams)
  // GET /api/v1/files?page&size&search&mimeType&folderId
  // returns PaginatedResult<FileMeta>; staleTime: 30s

useFile(id: string)
  // GET /api/v1/files/:id → FileMeta

useUploadFile()
  // POST /api/v1/files/upload (multipart/form-data, field: 'file')
  // onSuccess: invalidate ['files']

useUpdateFile(id: string)
  // PATCH /api/v1/files/:id { originalName?, folderId? }
  // onSuccess: invalidate ['files'], ['files', id]

useDeleteFile(id: string)
  // DELETE /api/v1/files/:id
  // onSuccess: invalidate ['files']

// entities/folder/folder.api.ts — hook signatures
useFolders(parentId?: string | null)
  // GET /api/v1/folders?parentId=... → Folder[]; staleTime: 60s

useCreateFolder()
  // POST /api/v1/folders { name, parentId? }
  // onSuccess: invalidate ['folders']

useUpdateFolder(id: string)
  // PATCH /api/v1/folders/:id { name }
  // onSuccess: invalidate ['folders']

useDeleteFolder(id: string)
  // DELETE /api/v1/folders/:id (cascade deletes all descendants + moves files to root)
  // onSuccess: invalidate ['folders'], ['files']

useFolderAncestors(id: string | null)
  // GET /api/v1/folders/:id/ancestors → FolderAncestor[]
  // returns [] when id is null (root); cache key: ['folders', id, 'ancestors']; staleTime: 60s
```

### Auth

```typescript
// shared/hooks/useAuth.ts (Zustand store types)

export interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  permissions: string[];     // ['user.create', 'role.view', ...]
}

export interface TokenPair {
  accessToken: string;
  expiresIn: number;
}
```

---

## UI State Types

```typescript
// shared types used across components

export interface PaginationParams {
  page: number;
  size: number;
  sort?: string;             // e.g., 'createdAt:desc'
  search?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;  // field-level errors
    correlationId: string;
  };
}

export type Theme = 'light' | 'dark';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}
```

---

## Zod Form Schemas (must match backend)

```typescript
// features/auth/auth.schema.ts
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string()
    .min(8)
    .regex(/[A-Z]/, 'Phải có ít nhất 1 chữ hoa')
    .regex(/[a-z]/, 'Phải có ít nhất 1 chữ thường')
    .regex(/[0-9]/, 'Phải có ít nhất 1 số')
    .regex(/[^A-Za-z0-9]/, 'Phải có ít nhất 1 ký tự đặc biệt'),
});

// features/user-management/user.schema.ts
export const createUserSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  username: z.string().min(3).max(50).optional(),
  temporaryPassword: z.string().min(8),
  roleId: z.string().uuid(),
  status: z.enum(['active', 'suspended', 'banned']).default('active'),
});

// features/role-management/role.schema.ts
export const createRoleSchema = z.object({
  code: z.string().min(1).max(50).regex(/^[A-Z_]+$/),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  permissionIds: z.array(z.string().uuid()).min(1),
});

// features/media-library/media.schema.ts
const INVALID_NAME_CHARS = /[/\\:*?"<>|]/;

export const createFolderSchema = z.object({
  name: z
    .string()
    .min(1, 'Tên thư mục không được rỗng')
    .max(255, 'Tên tối đa 255 ký tự')
    .refine((v) => !INVALID_NAME_CHARS.test(v), 'Tên chứa ký tự không hợp lệ'),
  parentId: z.string().uuid().nullable().optional(),
});

export const renameFileSchema = z.object({
  originalName: z
    .string()
    .min(1, 'Tên không được rỗng')
    .max(255, 'Tên tối đa 255 ký tự')
    .refine((v) => !INVALID_NAME_CHARS.test(v), 'Tên chứa ký tự không hợp lệ'),
});

export const renameFolderSchema = createFolderSchema.pick({ name: true });

// features/settings/email-config.schema.ts
export const emailConfigSchema = z.object({
  connectionMethod: z.enum(['smtp', 'sendgrid_api', 'mailgun_api', 'aws_ses']).default('smtp'),
  smtpHost: z.string().min(1, 'Vui lòng nhập địa chỉ SMTP server'),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  smtpSecurity: z.enum(['tls', 'ssl', 'none']).default('tls'),
  smtpUsername: z.string().min(1, 'Vui lòng nhập username'),
  smtpPassword: z.string().min(1, 'Vui lòng nhập password'),
  fromAddress: z.string().email('Địa chỉ email không hợp lệ'),
});
```

---

## Route Config (for BreadcrumbNav)

```typescript
// app/router.tsx route metadata
export const routes = [
  { path: '/dashboard',                label: 'Dashboard' },
  { path: '/users',                    label: 'Người dùng' },
  { path: '/users/new',                label: 'Tạo mới',   parent: '/users' },
  { path: '/users/:id',                label: 'Chỉnh sửa', parent: '/users' },
  { path: '/roles',                    label: 'Vai trò' },
  { path: '/roles/new',                label: 'Tạo mới',   parent: '/roles' },
  { path: '/roles/:id',                label: 'Chỉnh sửa', parent: '/roles' },
  { path: '/settings/system',          label: 'Hệ thống',  parent: '/settings' },
  { path: '/settings/notifications',   label: 'Thông báo', parent: '/settings' },
  { path: '/settings/email',           label: 'Email',     parent: '/settings' },
  { path: '/media',                    label: 'Phương tiện' },
];
```
