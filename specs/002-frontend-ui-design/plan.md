# Implementation Plan: Enterprise SaaS Frontend UI

**Branch**: `002-frontend-ui-design` | **Date**: 2026-06-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-frontend-ui-design/spec.md`

**Depends on**: `001-nodejs-modular-base` — backend API fully operational (all T001–T127 done); plus backend media patch T175–T180 (part of this spec)

---

## Summary

Implement the visual UI layer for the Enterprise SaaS Foundation Shell on top of the existing React 18 + Vite + Tailwind + shadcn/ui frontend scaffolded in spec 001. Covers 11 pages across 2 layout shells (Admin Shell sidebar + App Shell top-nav), full Light/Dark mode, Vietnamese i18n, and integration with all backend API endpoints from spec 001 (auth, users, roles, settings, notifications) **plus a new CMS-style Media Library feature** (US6, FR-UI-022–033). Includes a small backend patch (T175–T180) to expose missing storage APIs and add folder management.

---

## Technical Context

**Language/Version**: React 18 + TypeScript 5.x (`strict: true`) — Frontend + small backend patch (storage + folder module). Backend otherwise unchanged from spec 001.

**Primary Dependencies** (all already installed in spec 001):
- React 18, Vite 5, Tailwind CSS 3, shadcn/ui
- TanStack Query v5 (server state)
- Zustand 4 (client state: auth token, theme)
- React Hook Form + Zod (form validation)
- Axios (HTTP — via `shared/api/client.ts` singleton)
- React Router v6 (routing + guards)
- i18next + react-i18next (translations)
- date-fns (date formatting)
- clsx + tailwind-merge (`cn()` helper)

**New packages needed**:
- `lucide-react` — icon set (if not already installed via shadcn/ui)
- `next-themes` OR custom CSS variable approach for Dark mode (see research.md)

**Storage**: New `tbl_folders` DB model + FK `folderId` on `tbl_files`. S3 adapter patched for MinIO endpoint support. New env vars: `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`.

**Testing**: Vitest + React Testing Library (FE unit ≥70%). Playwright E2E for critical paths (login, create user).

**Target Platform**: Desktop (≥1280px) + Tablet (768–1279px). Mobile out of scope v1.

**Performance Goals**: First Contentful Paint < 1.5s. Theme switch < 200ms. Page navigation < 300ms (SPA).

**Constraints**:
- Imports MUST flow upward only: `shared → entities → features → widgets → pages → app` (P4)
- All API calls via `shared/api/client.ts` — never `fetch` directly in components (P16)
- TanStack Query for server state, Zustand for client state (P16)
- Forms: React Hook Form + Zod, Zod schemas must match backend schemas exactly (P16)
- `cn()` for conditional Tailwind classes (P16)
- No default exports for non-component modules (P13)

**Scale/Scope**: 10 pages, 2 layouts, ~35 components, 5 feature slices, connects to ~25 existing API endpoints.

---

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| P1 — Spec/Plan separation | spec.md has no tech stack; plan.md has all HOW | ✅ PASS |
| P4 — Feature-Sliced frontend | `app / pages / widgets / features / entities / shared` hierarchy | ✅ PASS |
| P13 — Naming conventions | PascalCase components, `useXxx` hooks, kebab-case files | ✅ PASS |
| P16 — Frontend standards | Axios singleton, TanStack Query, Zustand, RHF+Zod | ✅ PASS |
| P17 — Testing | Vitest ≥70% FE features; Playwright E2E critical flows | ✅ PASS |
| P18 — Security baseline | JWT from store (not localStorage raw), CORS handled by backend | ✅ PASS |
| P23 — Context window | No scanning node_modules/dist | ✅ PASS |

**Gate result: ALL PASS. Proceeding.**

---

## Backend Prerequisite Patch (Media Management — T175–T180)

> Spec 001 backend đã có storage module cơ bản nhưng thiếu các API cần thiết cho CMS media management. Tasks T175–T180 patch backend **TRƯỚC** khi build frontend media library.

### Backend API cần thêm

| Method | Endpoint | Permission | Mục đích |
|--------|----------|------------|---------|
| GET | `/api/v1/files` | `storage.list` | List files với pagination + search + mimeType filter + folderId |
| PATCH | `/api/v1/files/:id` | `storage.manage` | Rename file hoặc move sang folder khác |
| DELETE | `/api/v1/files/:id` | `storage.manage` | Soft delete file |
| GET | `/api/v1/folders` | `storage.list` | List direct children của parentId (lazy-load per expand); `parentId=null` → root folders |
| POST | `/api/v1/folders` | `storage.manage` | Tạo folder; backend validates depth ≤ `FOLDER_MAX_DEPTH` |
| PATCH | `/api/v1/folders/:id` | `storage.manage` | Rename folder |
| DELETE | `/api/v1/folders/:id` | `storage.manage` | Cascade soft-delete tất cả descendants + move files về root |
| GET | `/api/v1/folders/:id/ancestors` | `storage.list` | Trả về chain tổ tiên `[{id,name}]` từ root đến folder để render breadcrumb |
| POST | `/api/v1/settings/storage/test` | `settings.manage` | Test kết nối storage provider với credentials cung cấp; trả `{ connected, latencyMs?, error? }` |

### Folder DB Model (thêm vào Prisma schema)

```prisma
model Folder {
  id        String    @id @default(uuid())
  name      String
  parentId  String?
  parent    Folder?   @relation("FolderTree", fields: [parentId], references: [id])
  children  Folder[]  @relation("FolderTree")
  files     File[]    @relation("FolderFiles")
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  @@map("tbl_folders")
}
```

`File` model cần thêm: `folderId String?` + relation `folder Folder? @relation("FolderFiles", fields: [folderId], references: [id])`

### MinIO / S3 Config Fix

Thêm env vars:
- `STORAGE_ENDPOINT` — custom endpoint cho MinIO (e.g. `http://localhost:9000`); khi có → S3 adapter inject `endpoint` + `forcePathStyle: true`
- `STORAGE_BUCKET` — bucket name (thay thế `AWS_BUCKET`)
- `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` — credentials cho MinIO hoặc non-default AWS

### Storage Configuration UI (Phase 15)

Cấu hình storage provider từ Settings UI (không cần restart backend):

- **DB settings** (group `storage`): `storage.provider | storage.region | storage.endpoint | storage.bucket | storage.access_key | storage.secret_key` — seed qua `05_settings.ts`
- **`storage.factory.ts`**: `getStorageAdapter()` async — đọc settings từ Redis cache → build adapter → cache in-memory 60s; `invalidateStorageAdapterCache()` được gọi khi bất kỳ `storage.*` setting thay đổi
- **Provider support**: `local` (LocalFileStorageAdapter) | `s3` (S3FileStorageAdapter với `S3AdapterConfig`) | `minio` (S3FileStorageAdapter với endpoint + forcePathStyle) | `gcs` (placeholder, throws)
- **Test endpoint**: `POST /api/v1/settings/storage/test` — `local` luôn trả success; `s3/minio` tạo S3Client tạm thời và gọi `ListObjectsV2Command`
- **Frontend route**: `/settings/storage` — `StorageConfigForm` với radio card provider selector; fields phụ thuộc provider; nút Test Connection + Lưu thay đổi

### Notification Bell + SSE Real-time (Phase 16)

Transport quyết định: **SSE (Server-Sent Events)** — không cần library mới, Express native, auto-reconnect browser-side.

**Data flow:**
```
dispatch(dto) → notifRepo.create() → sseManager.push(userId, event)
                                    → forEach res in Map<userId> → res.write('data: ...\n\n')
```

**Backend:**
- `sse-manager.ts` — singleton `Map<userId, Set<Response>>`; `connect/disconnect/push`
- `GET /api/v1/notifications/stream` — auth → SSE headers → `sseManager.connect` → heartbeat 25s → cleanup on close
- `GET /api/v1/notifications/unread-count` — returns `{ count: number }`

**Frontend:**
- `useNotificationStream()` — `fetch` với `Authorization` header + `ReadableStream` reader (vì `EventSource` native không hỗ trợ custom headers); parse `data:` lines → invalidate TanStack Query → trigger bell animation; reconnect 3s
- `NotificationBell` — `@radix-ui/react-dropdown-menu` panel; badge "99+" max; `animate-bounce` 4s khi nhận mới; mark-as-read per-item + mark-all

**Scale note:** Hiện tại single-process (in-memory Map). Khi scale multi-instance: thêm Redis Pub/Sub — publish `notif:{userId}` → mọi instance subscribe → push đến connections của họ. Redis ioredis đã có sẵn.

---

## Project Structure

### Documentation (this feature)

```text
specs/002-frontend-ui-design/
├── plan.md              ← This file
├── research.md          ← Design decisions (Dark mode, icon set)
├── data-model.md        ← TypeScript types for frontend entities
├── quickstart.md        ← Frontend dev setup guide
├── checklists/
│   └── requirements.md
└── tasks.md             ← Generated by /speckit-tasks
```

### Source Code (frontend/src/ additions/modifications)

```text
frontend/src/
├── app/
│   ├── router.tsx                   ← ADD new routes (users/new, users/:id, roles/:id, settings/*)
│   ├── providers/
│   │   ├── ThemeProvider.tsx        ← NEW: wraps app with CSS variable theme
│   │   └── AuthProvider.tsx         ← EXISTS (spec 001 T115) — no change
│   └── globals.css                  ← UPDATE: add CSS variables for light/dark tokens
│
├── pages/
│   ├── LoginPage.tsx                ← UPDATE: add SocialLoginButtons, tab Register
│   ├── OAuthCallbackPage.tsx        ← NEW (spec 001 Phase 11 T136)
│   ├── DashboardPage.tsx            ← NEW: placeholder stats + welcome card
│   ├── UsersPage.tsx                ← UPDATE: replace stub with full UserTable + search
│   ├── CreateUserPage.tsx           ← NEW: full Create User form
│   ├── EditUserPage.tsx             ← NEW: Edit User form + Send Reset Link
│   ├── RolesPage.tsx                ← UPDATE: replace stub with full RoleTable
│   ├── CreateRolePage.tsx           ← NEW: role form + permission assignment
│   ├── EditRolePage.tsx             ← NEW: role form + permission matrix
│   ├── SettingsSystemPage.tsx       ← NEW: system config (General/Localization/Security/Maintenance)
│   ├── SettingsNotificationsPage.tsx ← NEW: notification channel toggles
│   ├── SettingsEmailPage.tsx         ← NEW: SMTP email configuration (FR-UI-034–036)
│   └── MediaLibraryPage.tsx         ← NEW: CMS media management (/media)
│
├── widgets/
│   └── AppShell/
│       ├── AdminShell.tsx           ← UPDATE: sidebar with logo, nav, user footer
│       ├── AdminSidebar.tsx         ← NEW: nav items with <Can> guards (includes /media)
│       └── Header.tsx               ← UPDATE: add ThemeToggle, notification badge, avatar dropdown
│
├── features/
│   ├── auth/
│   │   ├── LoginForm.tsx            ← UPDATE: integrate with new LoginPage tab layout
│   │   ├── RegisterForm.tsx         ← UPDATE: tab integration
│   │   ├── SocialLoginButtons.tsx   ← NEW: Google + Facebook <a> buttons
│   │   └── ForgotPasswordForm.tsx   ← EXISTS (spec 001) — no change
│   │
│   ├── user-management/             ← NEW feature slice
│   │   ├── UserTable.tsx            ← data table with search, filter, pagination
│   │   ├── UserTableRow.tsx         ← row with status badge, eye icon, three-dot menu
│   │   ├── CreateUserForm.tsx       ← RHF+Zod: Personal Info + Account + Access sections
│   │   ├── EditUserForm.tsx         ← RHF+Zod: edit + security section + Send Reset Link
│   │   └── UserStatusBadge.tsx      ← active/suspended/banned badge
│   │
│   ├── role-management/             ← NEW feature slice
│   │   ├── RoleTable.tsx            ← list with system-role badge (locked)
│   │   ├── RoleForm.tsx             ← create/edit form
│   │   └── PermissionMatrix.tsx     ← checkboxes grouped by module
│   │
│   ├── settings/                    ← NEW feature slice
│   │   ├── SystemSettingsForm.tsx   ← General panel: Site Name, Logo, Maintenance toggle
│   │   ├── SystemSettingsNav.tsx    ← NEW: vertical card nav (General/Localization/Security/Maintenance) with icon + activeItem/onSelect props — used INSIDE SettingsSystemPage only
│   │   ├── LocalizationForm.tsx     ← NEW (FR-UI-037): Language, Timezone, DateFormat, Currency dropdowns + Multi-language toggles + Discard/Save buttons
│   │   ├── LogoUpload.tsx           ← UPDATED: reuses useUploadFile() hook from entities/file
│   │   ├── SettingsSubNav.tsx       ← outer horizontal tab nav: Hệ thống | Email | Thông báo
│   │   ├── NotificationToggles.tsx  ← grouped event toggles with auto-save
│   │   └── EmailConfigForm.tsx      ← SMTP form (Connection Method, Server, Port, Security, Credentials, From address, Test Connection + Save)
│   │
│   └── media-library/               ← NEW feature slice (US6)
│       ├── FolderTree.tsx           ← sidebar: flat folder list with expand/collapse
│       ├── FolderCreateModal.tsx    ← Dialog tạo thư mục mới (RHF + createFolderSchema)
│       ├── FileUploader.tsx         ← drag-drop zone + multi-file + progress bar (reusable)
│       ├── FileCard.tsx             ← grid item: thumbnail/icon + tên + 3-dot context menu
│       ├── MediaGrid.tsx            ← grid view: renders FileCard list + skeleton + empty state
│       ├── MediaList.tsx            ← table/list view: DataTable với columns file metadata
│       ├── MediaFilters.tsx         ← search + type filter (Tất cả/Hình ảnh/Tài liệu) + toggle
│       ├── FilePreviewModal.tsx     ← lightbox cho ảnh; metadata + download cho docs
│       ├── FileRenameInline.tsx     ← inline input đổi tên (Enter submit, Escape cancel)
│       └── FileMoveModal.tsx        ← modal chọn thư mục đích khi di chuyển file
│
├── entities/
│   ├── user/
│   │   ├── user.api.ts              ← TanStack Query hooks: useUsers, useUser, useCreateUser, useUpdateUser
│   │   └── user.types.ts            ← UserProfile, CreateUserDto, UpdateUserDto
│   ├── role/
│   │   ├── role.api.ts              ← useRoles, useRole, useCreateRole, useUpdateRole, usePermissions
│   │   └── role.types.ts            ← Role, Permission, AssignPermissionsDto
│   ├── settings/
│   │   ├── settings.api.ts          ← useSettings, useUpdateSetting, usePublicSettings
│   │   └── settings.types.ts        ← Setting, SettingGroup, NotificationPreference
│   ├── file/                        ← NEW
│   │   ├── file.api.ts              ← useFiles, useFile, useUploadFile, useUpdateFile, useDeleteFile
│   │   └── file.types.ts            ← FileMeta, FileCategory, FileFilterParams, UpdateFileDto
│   └── folder/                      ← NEW
│       ├── folder.api.ts            ← useFolders, useCreateFolder, useUpdateFolder, useDeleteFolder
│       └── folder.types.ts          ← Folder, CreateFolderDto, UpdateFolderDto
│
└── shared/
    ├── ui/
    │   ├── DataTable.tsx            ← EXISTS (spec 001 T118) — UPDATE with search slot + action col
    │   ├── PageHeader.tsx           ← EXISTS — no change
    │   ├── StatusBadge.tsx          ← NEW: variant prop (active/suspended/banned/approved/pending)
    │   ├── ThemeToggle.tsx          ← NEW: sun/moon icon button → toggles theme
    │   ├── BreadcrumbNav.tsx        ← NEW: renders breadcrumb from route config
    │   └── ConfirmDialog.tsx        ← NEW: reusable confirm modal (used for Maintenance Mode)
    ├── hooks/
    │   ├── useAuth.ts               ← EXISTS (spec 001 T115) — no change
    │   ├── useTheme.ts              ← NEW: reads/writes theme (localStorage + CSS class)
    │   └── usePermission.ts         ← EXISTS (spec 001 T116) — no change
    └── api/
        └── client.ts                ← EXISTS (spec 001 T114) — no change
```

---

## Page Routes

| Route | Page Component | Layout | Auth | Permission |
|---|---|---|---|---|
| `/login` | `LoginPage` | None (centered card) | Public | — |
| `/auth/callback` | `OAuthCallbackPage` | None | Public | — |
| `/` | redirect → `/dashboard` | — | Required | — |
| `/dashboard` | `DashboardPage` | AdminShell | Required | any |
| `/users` | `UsersPage` | AdminShell | Required | `user.view.all` |
| `/users/new` | `CreateUserPage` | AdminShell | Required | `user.create` |
| `/users/:id` | `EditUserPage` | AdminShell | Required | `user.update.all` |
| `/roles` | `RolesPage` | AdminShell | Required | `role.view` |
| `/roles/new` | `CreateRolePage` | AdminShell | Required | `role.create` |
| `/roles/:id` | `EditRolePage` | AdminShell | Required | `role.update` |
| `/settings/system` | `SettingsSystemPage` | AdminShell | Required | `settings.manage` |
| `/settings/notifications` | `SettingsNotificationsPage` | AdminShell | Required | `settings.view` |
| `/settings/email` | `SettingsEmailPage` | AdminShell | Required | `settings.manage` |
| `/media` | `MediaLibraryPage` | AdminShell | Required | `storage.list` |
| `*` | `NotFoundPage` | AdminShell | — | — |

---

## API Mapping

### Auth

| UI Action | API Endpoint | Hook / Handler |
|---|---|---|
| Đăng nhập email/pw | `POST /api/v1/auth/login` | `LoginForm` → `useAuth().login()` |
| Đăng ký | `POST /api/v1/auth/register` | `RegisterForm` |
| Đăng nhập Google | `GET /api/v1/auth/google` | `<a href>` (browser redirect) |
| Đăng nhập Facebook | `GET /api/v1/auth/facebook` | `<a href>` (browser redirect) |
| OAuth callback | `—` | `OAuthCallbackPage` reads `?access_token` |
| Quên mật khẩu | `POST /api/v1/auth/forgot-password` | `ForgotPasswordForm` |
| Refresh token | `POST /api/v1/auth/refresh` | Axios interceptor (auto) |
| Đăng xuất | `POST /api/v1/auth/logout` | Header avatar dropdown |

### Users

| UI Action | API Endpoint | TanStack Query Hook |
|---|---|---|
| Xem danh sách | `GET /api/v1/users?page&size&search` | `useUsers(params)` |
| Xem chi tiết | `GET /api/v1/users/:id` | `useUser(id)` |
| Tạo user mới | `POST /api/v1/users` | `useCreateUser()` |
| Cập nhật user | `PATCH /api/v1/users/:id` | `useUpdateUser(id)` |
| Đổi trạng thái | `PATCH /api/v1/users/:id/status` | `useUpdateUser(id)` |
| Gửi reset link | `POST /api/v1/auth/forgot-password` | inline call |
| Upload avatar | `POST /api/v1/files/upload` | `LogoUpload` |

### Roles & Permissions

| UI Action | API Endpoint | TanStack Query Hook |
|---|---|---|
| Xem danh sách roles | `GET /api/v1/roles` | `useRoles()` |
| Tạo role | `POST /api/v1/roles` | `useCreateRole()` |
| Cập nhật role | `PATCH /api/v1/roles/:id` | `useUpdateRole(id)` |
| Xóa role | `DELETE /api/v1/roles/:id` | `useDeleteRole(id)` |
| Xem tất cả permissions | `GET /api/v1/permissions` | `usePermissions()` |
| Gán permissions | `POST /api/v1/roles/:id/permissions` | `useAssignPermissions(roleId)` |
| Thu hồi permission | `DELETE /api/v1/roles/:id/permissions/:permId` | inline mutation |

### Settings

| UI Action | API Endpoint | TanStack Query Hook |
|---|---|---|
| Load cài đặt | `GET /api/v1/settings` | `useSettings()` |
| Lưu cài đặt | `PATCH /api/v1/settings/:key` | `useUpdateSetting()` |
| Upload logo | `POST /api/v1/files/upload` | `useUploadFile()` (reused from entities/file) |
| Load public settings | `GET /api/v1/settings/public` | `usePublicSettings()` |
| Test SMTP connection | `POST /api/v1/settings/email/test` | `useTestEmailConnection()` mutation |

### Media Library

| UI Action | API Endpoint | TanStack Query Hook |
|---|---|---|
| List files | `GET /api/v1/files?page&size&search&mimeType&folderId` | `useFiles(params)` |
| Get file meta | `GET /api/v1/files/:id` | `useFile(id)` |
| Upload file(s) | `POST /api/v1/files/upload` | `useUploadFile()` |
| Rename / move file | `PATCH /api/v1/files/:id` | `useUpdateFile(id)` |
| Delete file | `DELETE /api/v1/files/:id` | `useDeleteFile(id)` |
| List folders | `GET /api/v1/folders?parentId` | `useFolders(parentId?)` |
| Create folder | `POST /api/v1/folders` | `useCreateFolder()` |
| Rename folder | `PATCH /api/v1/folders/:id` | `useUpdateFolder(id)` |
| Delete folder | `DELETE /api/v1/folders/:id` | `useDeleteFolder(id)` |

---

## Dark Mode Implementation

**Strategy**: CSS custom properties (variables) controlled by `data-theme="dark"` on `<html>`. No runtime JS overhead beyond toggling the attribute.

```css
/* globals.css */
:root {
  --bg-primary: #ffffff;
  --text-primary: #111827;
  --border: #e5e7eb;
  /* ... Tailwind tokens */
}
[data-theme="dark"] {
  --bg-primary: #111827;
  --text-primary: #f9fafb;
  --border: #374151;
}
```

`useTheme.ts` hook: reads from `localStorage('theme')` → sets `document.documentElement.dataset.theme` → exports `{ theme, toggleTheme }`.

`ThemeProvider.tsx`: on mount, reads OS preference (`prefers-color-scheme`) as default if no localStorage value.

---

## Component Build Layers

Tasks are grouped into layers; each layer depends on the previous.

### Layer 1: Foundation (globals + theme)
1. Update `globals.css` — CSS variable tokens for light/dark
2. `useTheme.ts` hook + `ThemeProvider.tsx`
3. `ThemeToggle.tsx` component

### Layer 2: Shared UI primitives
4. `StatusBadge.tsx` — active/suspended/banned/approved/pending variants
5. `BreadcrumbNav.tsx` — renders from route config
6. `ConfirmDialog.tsx` — reusable confirm modal
7. Update `DataTable.tsx` — add search slot + action column support

### Layer 3: Admin Shell layout
8. `AdminSidebar.tsx` — nav items with `<Can>` guards
9. Update `AdminShell.tsx` — sidebar + Header wired together
10. Update `Header.tsx` — ThemeToggle + notification badge + avatar dropdown

### Layer 4: Auth pages (with social login)
11. `SocialLoginButtons.tsx` — Google + Facebook buttons
12. Update `LoginPage.tsx` — tab layout + SocialLoginButtons
13. `OAuthCallbackPage.tsx` — reads `?access_token`
14. Add route `/auth/callback` to router.tsx

### Layer 5: Entity types + API hooks
15. `user.types.ts` + `user.api.ts` — TanStack Query hooks for user CRUD
16. `role.types.ts` + `role.api.ts` — TanStack Query hooks for role/permission
17. `settings.types.ts` + `settings.api.ts` — hooks for settings

### Layer 6: User management feature
18. `UserStatusBadge.tsx`
19. `UserTable.tsx` — with search, filter, pagination
20. `CreateUserForm.tsx` — RHF+Zod, 3 sections
21. `EditUserForm.tsx` — RHF+Zod + Send Reset Link
22. `UsersPage.tsx` + `CreateUserPage.tsx` + `EditUserPage.tsx`

### Layer 7: Role management feature
23. `RoleTable.tsx` — with system-role lock badge
24. `PermissionMatrix.tsx` — grouped checkboxes per module
25. `RoleForm.tsx`
26. `RolesPage.tsx` + `CreateRolePage.tsx` + `EditRolePage.tsx`

### Layer 8: Settings feature
27. `SettingsSubNav.tsx` — outer horizontal tab nav (Hệ thống | Email | Thông báo) linking to routes
28. `SystemSettingsNav.tsx` — NEW inner vertical card nav (General / Localization / Security / Maintenance) with icon + activeItem/onSelect, used only inside SettingsSystemPage
29. `LogoUpload.tsx` — file upload + preview + Remove
30. `SystemSettingsForm.tsx` — General panel: Site Name, Logo, Maintenance mode
31. `LocalizationForm.tsx` — NEW (FR-UI-037): Default Language + Timezone + Date Format + Currency dropdowns; Multi-language toggles (Vietnamese, French); Discard + Save Localization buttons
32. `NotificationToggles.tsx` — auto-save channel toggles grouped by event
33. `SettingsSystemPage.tsx` — UPDATED: 2-col layout (SystemSettingsNav 240px left + dynamic panel right); state-based switching between General / Localization / Security / Maintenance panels; `SettingsNotificationsPage.tsx` unchanged
34. `EmailConfigForm.tsx` — SMTP form done (Phase 12)
35. `SettingsEmailPage.tsx` — done (Phase 12)
36. Backend: seed localization.* setting keys (group `localization`): `localization.default_language`, `localization.timezone`, `localization.date_format`, `localization.currency`, `localization.lang_vi`, `localization.lang_fr`

### Layer 9: Dashboard
32. `DashboardPage.tsx` — welcome card + placeholder stats (user count, role count)

### Layer 10: Router + guards
33. Update `router.tsx` — all new routes + permission-based guards
34. Update `router.tsx` — add `/settings/system`, `/settings/notifications`, `/media`

### Layer 11: Tests + E2E
35. Vitest unit tests for forms (CreateUserForm, LoginForm, PermissionMatrix)
36. Playwright E2E: login flow, create user flow, theme toggle persistence

### Layer 12: Backend Media Patch (T175–T180) — must run BEFORE Layer 13
37. Prisma schema: add `Folder` model + `folderId` FK on `File`; run migration
38. storage.repository: add `findFiles`, `updateFile`; storage.routes: add list/update/delete routes
39. folder module: repository + service + controller + routes (`/api/v1/folders`)
40. Permissions seed: add `storage.list`, `storage.manage` to ADMIN + SUPER_ADMIN roles
41. env.config.ts + s3.adapter.ts: MinIO endpoint support
42. Register `folderRouter` in app.ts

### Layer 13: Media Library Frontend (T181–T198)
43. `file.types.ts` + `file.api.ts` — FileMeta types + TanStack hooks (useFiles, useUploadFile, useUpdateFile, useDeleteFile)
44. `folder.types.ts` + `folder.api.ts` — Folder types + hooks (useFolders, useCreateFolder, useUpdateFolder, useDeleteFolder)
45. `FileUploader.tsx` — drag-drop multi-file upload with progress bar per file
46. `FolderTree.tsx` — sidebar recursive tree: lazy-load children per expand, hasChildren indicator, "Tạo thư mục con" context menu, depth guard
47. `FolderCreateModal.tsx` — Dialog + RHF + createFolderSchema
48. `FileCard.tsx` — grid item with thumbnail/icon + 3-dot context menu
49. `MediaGrid.tsx` + `MediaList.tsx` — grid/table views with skeleton + empty state
50. `MediaFilters.tsx` — search + type filter + grid/list toggle (localStorage persist)
51. `FilePreviewModal.tsx` — lightbox for images; metadata + download for docs
52. `FileRenameInline.tsx` — inline input with validation
53. `FileMoveModal.tsx` — folder picker dialog
54. `MediaLibraryPage.tsx` — 2-col layout: FolderTree + toolbar + MediaGrid/MediaList + Pagination
55. Update `AdminSidebar.tsx` — add "Phương tiện" nav item (`<Images>` icon, `/media`, `storage.list` guard)
56. Update `router.tsx` — add `/media` route with `requirePermission('storage.list')`
57. Refactor `LogoUpload.tsx` — reuse `useUploadFile()` from `entities/file/file.api.ts`
58. Vitest unit tests: FileUploader, FolderTree
59. Playwright E2E: `/media` — create folder → upload file → rename → move → delete

---

## Complexity Tracking

Backend patch (T175–T180): 1 new DB model (`tbl_folders`), 7 new API endpoints, 2 new permissions. All follow existing patterns (layered Routes→Controller→Service→Repository). No breaking changes.

Frontend (T181–T198): 1 new page, 10 new components, 2 new entity slices. All follow Feature-Sliced Design (P4). Constitution principles satisfied.

### Layer 14: Hierarchical Folder Support (Phase 14 — T207–T214)

**New env var**: `FOLDER_MAX_DEPTH=10` (default 10, configurable per deployment).

**Backend changes**:
- `env.config.ts`: add `FOLDER_MAX_DEPTH` → `config.storage.folderMaxDepth`
- `folder.repository.ts`: add `getFolderDepth(id)` (iterative parentId walk); add `hasChildren: boolean` to `FolderNode` via `_count.children`; add `getAncestors(id)` returning `{id,name}[]` chain from root
- `folder.service.ts`: validate depth ≤ `config.storage.folderMaxDepth` on `createFolder`; cascade soft-delete all descendants in `deleteFolder`
- `folder.controller.ts` + routes: add `GET /api/v1/folders/:id/ancestors` endpoint

**Frontend changes**:
- `folder.types.ts`: add `hasChildren: boolean` + `depth: number` to `Folder`
- `folder.api.ts`: add `useFolderAncestors(id)` hook → `GET /api/v1/folders/:id/ancestors`
- `FolderTree.tsx`: rewrite as recursive expandable tree — each `FolderItem` manages `isExpanded` state + calls `useFolders(folder.id)` lazily; shows ▶/▼ chevron when `hasChildren`; context menu adds "Tạo thư mục con" (disabled at max depth)
- `MediaLibraryPage.tsx`: breadcrumb uses `useFolderAncestors(activeFolderId)` for full path display
