# API ↔ Frontend Mapping Report

> **Generated**: 2026-06-22  
> **Purpose**: Verify all backend API routes are covered by the frontend, and flag mismatches before integration testing.

---

## 1. Backend API Reference (All Routes)

Base URL: `http://localhost:3000/api/v1`  
Auth: `Authorization: Bearer <access_token>` unless marked *(public)*

### 1.1 Health

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/health` | *(public)* | — |

### 1.2 Auth

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| POST | `/auth/register` | *(public)* | — |
| POST | `/auth/login` | *(public)* | — |
| POST | `/auth/refresh` | *(public — uses cookie)* | — |
| POST | `/auth/logout` | Bearer | — |
| POST | `/auth/logout-all` | Bearer | — |
| POST | `/auth/forgot-password` | *(public)* | — |
| POST | `/auth/reset-password` | *(public)* | — |
| POST | `/auth/verify-email` | *(public)* | — |
| GET | `/auth/google` | *(public)* | — |
| GET | `/auth/google/callback` | *(public)* | — |
| GET | `/auth/facebook` | *(public)* | — |
| GET | `/auth/facebook/callback` | *(public)* | — |

### 1.3 Users

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/users/me` | Bearer | — |
| PATCH | `/users/me` | Bearer | — |
| POST | `/users/me/change-password` | Bearer | — |
| GET | `/users/me/sessions` | Bearer | — |
| DELETE | `/users/me/sessions/:id` | Bearer | — |
| GET | `/users` | Bearer | `user.view.all` |
| GET | `/users/:id` | Bearer | `user.view.all` |
| PATCH | `/users/:id/status` | Bearer | `user.update.all` |

> ⚠️ **No `POST /users`, `PATCH /users/:id` (general), `DELETE /users/:id`** — these are missing from the backend.

### 1.4 RBAC

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/roles` | Bearer | `role.view` |
| POST | `/roles` | Bearer | `role.create` |
| PATCH | `/roles/:id` | Bearer | `role.update` |
| DELETE | `/roles/:id` | Bearer | `role.delete` |
| GET | `/permissions` | Bearer | `permission.view` |
| POST | `/roles/:id/permissions` | Bearer | `role.update` |
| DELETE | `/roles/:id/permissions/:permId` | Bearer | `role.update` |
| POST | `/users/:userId/roles` | Bearer | `user.update.all` |

> ⚠️ **No `GET /roles/:id`** — individual role fetch is missing from backend.

### 1.5 Settings

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/settings/public` | *(public)* | — |
| GET | `/settings` | Bearer | `settings.view` |
| PATCH | `/settings/:key` | Bearer | `settings.manage` |

### 1.6 Files (Storage)

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/files` | Bearer | `storage.list` |
| POST | `/files/upload` | Bearer | `storage.upload` |
| GET | `/files/:id` | Bearer | `storage.view` |
| PATCH | `/files/:id` | Bearer | `storage.manage` |
| DELETE | `/files/:id` | Bearer | `storage.manage` |

### 1.7 Folders

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/folders` | Bearer | `storage.list` |
| POST | `/folders` | Bearer | `storage.manage` |
| PATCH | `/folders/:id` | Bearer | `storage.manage` |
| DELETE | `/folders/:id` | Bearer | `storage.manage` |

### 1.8 Audit Logs

| Method | Path | Auth | Permission | Query params |
|--------|------|------|------------|-------------|
| GET | `/audit-logs` | Bearer | `audit.view` | `actorId`, `entityType`, `entityId`, `action`, `from`, `to`, `page`, `size` |

### 1.9 Notifications

| Method | Path | Auth | Permission |
|--------|------|------|------------|
| GET | `/notifications` | Bearer | `notification.view` |
| PATCH | `/notifications/:id/read` | Bearer | — |
| POST | `/notifications/read-all` | Bearer | — |

### 1.10 i18n

| Method | Path | Auth |
|--------|------|------|
| GET | `/i18n/:lang` | *(public)* |

---

## 2. Frontend API Usage

### 2.1 Auth calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `useAuth.ts` — `login()` | POST | `/auth/login` | ✅ |
| `useAuth.ts` — `logout()` | POST | `/auth/logout` | ✅ |
| `useAuth.ts` — `hydrate()` | POST | `/auth/refresh` | ✅ |
| `useAuth.ts` — `hydrate()` | GET | `/users/me` | ✅ |
| `apiClient` interceptor | POST | `/auth/refresh` | ✅ |
| `RegisterPage.tsx` | POST | `/auth/register` | ✅ |
| `ForgotPasswordForm.tsx` | POST | `/auth/forgot-password` | ✅ |
| `ResetPasswordForm.tsx` | POST | `/auth/reset-password` | ✅ |
| `SocialLoginButtons.tsx` | GET | `/auth/google` | ✅ (redirect) |
| `SocialLoginButtons.tsx` | GET | `/auth/facebook` | ✅ (redirect) |
| `OAuthCallbackPage.tsx` | — | `/auth/google/callback` | ✅ (token param) |

### 2.2 User calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `ProfilePage.tsx` | GET | `/users/me` | ✅ |
| `ProfilePage.tsx` | PATCH | `/users/me` | ✅ |
| `ProfilePage.tsx` | GET | `/users/me/sessions` | ✅ |
| `ProfilePage.tsx` | DELETE | `/users/me/sessions/:id` | ✅ |
| `ChangePasswordForm.tsx` | POST | `/users/me/change-password` | ✅ |
| `user.api.ts` — `useUsers()` | GET | `/users` | ✅ |
| `user.api.ts` — `useUser(id)` | GET | `/users/:id` | ✅ |
| `user.api.ts` — `useCreateUser()` | POST | `/users` | ❌ **Missing in backend** |
| `user.api.ts` — `useUpdateUser(id)` | PATCH | `/users/:id` | ❌ **Backend only has `/users/:id/status`** |
| `user.api.ts` — `useDeleteUser()` | DELETE | `/users/:id` | ❌ **Missing in backend** |
| `user.api.ts` — `useSendPasswordReset()` | POST | `/auth/forgot-password` | ✅ |

### 2.3 RBAC calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `role.api.ts` — `useRoles()` | GET | `/roles` | ✅ |
| `role.api.ts` — `useRole(id)` | GET | `/roles/:id` | ❌ **Missing in backend** |
| `role.api.ts` — `useCreateRole()` | POST | `/roles` | ✅ |
| `role.api.ts` — `useUpdateRole(id)` | PATCH | `/roles/:id` | ✅ |
| `role.api.ts` — `useDeleteRole()` | DELETE | `/roles/:id` | ✅ |
| `role.api.ts` — `usePermissions()` | GET | `/permissions` | ✅ |
| `role.api.ts` — `useAssignPermissions(roleId)` | **PUT** | `/roles/:id/permissions` | ❌ **Method mismatch: backend is POST** |
| `AssignPermissionsDialog.tsx` | POST | `/roles/:id/permissions` | ✅ (correct method) |

### 2.4 Settings calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `settings.api.ts` — `useSettings()` | GET | `/settings` | ✅ |
| `settings.api.ts` — `useUpdateSetting()` | PATCH | `/settings/:key` | ✅ |
| *(not implemented)* | GET | `/settings/public` | ⚠️ **Not called by FE** |

### 2.5 Files / Media Library calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `file.api.ts` — `useFiles()` | GET | `/files` | ✅ |
| `file.api.ts` — `useFile(id)` | GET | `/files/:id` | ✅ |
| `file.api.ts` — `useUploadFile()` | POST | `/files/upload` | ✅ |
| `FileUploader.tsx` (direct) | POST | `/files/upload` | ✅ |
| `file.api.ts` — `useUpdateFile(id)` | PATCH | `/files/:id` | ✅ |
| `file.api.ts` — `useDeleteFile(id)` | DELETE | `/files/:id` | ✅ |
| `folder.api.ts` — `useFolders()` | GET | `/folders` | ✅ |
| `folder.api.ts` — `useCreateFolder()` | POST | `/folders` | ✅ |
| `folder.api.ts` — `useUpdateFolder(id)` | PATCH | `/folders/:id` | ✅ |
| `folder.api.ts` — `useDeleteFolder(id)` | DELETE | `/folders/:id` | ✅ |

### 2.6 Audit Log calls

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| `AuditLogPage.tsx` | GET | `/audit-logs` | ✅ |

### 2.7 Notifications

| Call site | Method | Endpoint | Status |
|-----------|--------|----------|--------|
| *(not implemented)* | GET | `/notifications` | ❌ **No FE entity/hook** |
| *(not implemented)* | PATCH | `/notifications/:id/read` | ❌ **No FE entity/hook** |
| *(not implemented)* | POST | `/notifications/read-all` | ❌ **No FE entity/hook** |

---

## 3. Gap Analysis Summary

### 3.1 Critical Gaps — Backend routes missing (FE calls a non-existent endpoint)

| # | FE Call | Expected Endpoint | Impact | Fix |
|---|---------|-------------------|--------|-----|
| G1 | `useCreateUser()` | `POST /users` | CreateUserPage will 404 | Add `POST /api/v1/users` to userRouter |
| G2 | `useUpdateUser(id)` | `PATCH /users/:id` | EditUserForm will 404 | Add `PATCH /api/v1/users/:id` (full update) to userRouter |
| G3 | `useDeleteUser()` | `DELETE /users/:id` | Delete user button broken | Add `DELETE /api/v1/users/:id` to userRouter |
| G4 | `useRole(id)` | `GET /roles/:id` | EditRolePage will 404 | Add `GET /api/v1/roles/:id` to rbacRouter |
| G5 | `useAssignPermissions()` uses PUT | `PUT /roles/:id/permissions` | Method not allowed | Change `role.api.ts` to use POST (backend method) |

### 3.2 Medium Gaps — Backend routes not consumed by FE

| # | Backend Endpoint | Status | Notes |
|---|------------------|--------|-------|
| M1 | `POST /auth/logout-all` | ⚠️ Not wired in FE | Could add "Logout all devices" button in ProfilePage sessions section |
| M2 | `POST /auth/verify-email` | ⚠️ Not wired in FE | Email verification flow page missing |
| M3 | `POST /users/:userId/roles` | ⚠️ Not wired in FE | EditUserForm doesn't assign roles via this endpoint |
| M4 | `DELETE /roles/:id/permissions/:permId` | ⚠️ Not wired in FE | Granular revoke; FE uses bulk assign only |
| M5 | `GET /settings/public` | ⚠️ Not wired in FE | Could preload app name/logo before auth |
| M6 | `GET /notifications` | ⚠️ No FE component | Notification bell/panel not implemented |
| M7 | `PATCH /notifications/:id/read` | ⚠️ No FE component | See M6 |
| M8 | `POST /notifications/read-all` | ⚠️ No FE component | See M6 |
| M9 | `GET /i18n/:lang` | ⚠️ Not called by FE | i18next may bundle translations instead |

### 3.3 FE → Page Mapping

| Page | Route | Backend Calls | Status |
|------|-------|---------------|--------|
| LoginPage | `/login` | `POST /auth/login`, OAuth redirects | ✅ |
| RegisterPage | `/register` (tab) | `POST /auth/register` | ✅ |
| OAuthCallbackPage | `/auth/callback` | Token from query param | ✅ |
| DashboardPage | `/` | (no API calls, stats TBD) | ⚠️ No data fetching yet |
| ProfilePage | `/profile` | GET/PATCH `/users/me`, sessions | ✅ |
| UsersPage | `/users` | `GET /users` | ✅ |
| CreateUserPage | `/users/new` | `POST /users` | ❌ **G1** |
| EditUserPage | `/users/:id` | `GET /users/:id`, `PATCH /users/:id` | ❌ **G4 (role), G2 (update)** |
| RolesPage | `/roles` | `GET /roles` | ✅ |
| CreateRolePage | `/roles/new` | `POST /roles`, `GET /permissions` | ✅ |
| EditRolePage | `/roles/:id` | `GET /roles/:id` | ❌ **G4** |
| SettingsSystemPage | `/settings/system` | `GET /settings`, `PATCH /settings/:key` | ✅ |
| SettingsNotificationsPage | `/settings/notifications` | `GET /settings` (notification keys) | ✅ (via settings) |
| AuditLogPage | `/audit` | `GET /audit-logs` | ✅ |
| MediaLibraryPage | `/media` | `GET /files`, `POST /files/upload`, `GET /folders`, etc. | ✅ |

---

## 4. Action Plan (Priority Order)

### Phase A — Critical fixes (blocks page functionality)

| Task | File to change | Change |
|------|---------------|--------|
| A1 | `backend/src/modules/user/user.routes.ts` | Add `POST /users`, `PATCH /users/:id`, `DELETE /users/:id` |
| A2 | `backend/src/modules/user/user.controller.ts` | Add `createUser`, `updateUser`, `deleteUser` handlers |
| A3 | `backend/src/modules/rbac/rbac.routes.ts` | Add `GET /roles/:id` |
| A4 | `backend/src/modules/rbac/rbac.controller.ts` | Add `getRoleById` handler |
| A5 | `frontend/src/entities/role/role.api.ts` | Change `useAssignPermissions` from `PUT` → `POST` |

### Phase B — Medium (enhances UX, not blocking)

| Task | Notes |
|------|-------|
| B1 | Add "Đăng xuất tất cả thiết bị" button in ProfilePage → calls `POST /auth/logout-all` |
| B2 | Add email verification page (`/verify-email?token=xxx`) → calls `POST /auth/verify-email` |
| B3 | Wire `POST /users/:userId/roles` in EditUserForm for role assignment |
| B4 | Add notification bell widget using `GET /notifications`, mark-read endpoints |
| B5 | Call `GET /settings/public` on app init to preload logo/name before auth |

### Phase C — Nice-to-have

| Task | Notes |
|------|-------|
| C1 | Load i18n from `/i18n/:lang` instead of bundled JSON |
| C2 | Granular permission revoke (`DELETE /roles/:id/permissions/:permId`) in role editor |

---

## 5. Verification Status

| Module | Backend | Frontend Hook | UI Page | Overall |
|--------|---------|--------------|---------|---------|
| Auth (login/register/oauth) | ✅ | ✅ | ✅ | ✅ **OK** |
| Auth (logout-all, verify-email) | ✅ | ❌ | ❌ | ⚠️ Partial |
| User profile + sessions | ✅ | ✅ | ✅ | ✅ **OK** |
| User admin (CRUD) | ✅ Fixed 2026-06-22 | ✅ hooks | ✅ pages | ✅ **OK** |
| Roles (list/create/update/delete) | ✅ | ✅ | ✅ | ✅ **OK** |
| Roles (get by ID) | ✅ Fixed 2026-06-22 | ✅ hook | ✅ page | ✅ **OK** |
| Permissions assign | ✅ (POST) | ✅ Fixed 2026-06-22 | ✅ | ✅ **OK** |
| Settings (admin) | ✅ | ✅ | ✅ | ✅ **OK** |
| Files / Media Library | ✅ | ✅ | ✅ | ✅ **OK** |
| Folders | ✅ | ✅ | ✅ | ✅ **OK** |
| Audit Logs | ✅ | ✅ | ✅ | ✅ **OK** |
| Notifications | ✅ | ❌ | ❌ | ❌ **Not implemented** |
| i18n | ✅ | ❌ (bundled) | — | ⚠️ Acceptable |
| Health | ✅ | — | — | ✅ **OK** |

---

*Last updated: 2026-06-22 by speckit-implement*
