# Tasks: Enterprise SaaS Frontend UI

**Input**: Design documents from `specs/002-frontend-ui-design/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | quickstart.md ✅

**Depends on**: All tasks T001–T138 from `specs/001-nodejs-modular-base/tasks.md` DONE ✅

**Tests**: Vitest unit (≥70% FE features) + Playwright E2E for critical paths. Included in Polish phase.

**Organization**: Tasks start at T139 (continuing from spec 001). Grouped by user story to enable independent testing.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no shared state)
- **[Story]**: Which user story (US1–US5) from spec.md
- Each task includes exact file path

## Path Conventions

- `frontend/src/` — React SPA source
- `frontend/tests/` — Vitest unit + Playwright E2E
- Design mockups ref: `design-frontend/stitch_enterprise_saas_foundation_shell/`

---

## Phase 1: Foundation & Admin Shell (Blocking Prerequisites)

**Purpose**: CSS theme tokens, shared UI primitives, Admin Shell layout — MUST complete before any user story page.

**⚠️ CRITICAL**: No user story pages can be built until this phase is complete.

- [x] T139 Update `frontend/src/app/globals.css`: add CSS custom property tokens for light/dark — `:root { --bg-primary, --bg-secondary, --text-primary, --text-muted, --border, --ring }` and `[data-theme="dark"] { /* dark overrides */ }`; update `frontend/tailwind.config.ts` to use `darkMode: ['attribute', 'data-theme']`
- [x] T140 [P] [US5] Create `frontend/src/shared/hooks/useTheme.ts` (Zustand slice OR plain hook: reads `localStorage('app-theme')` → fallback `window.matchMedia('prefers-color-scheme:dark')` → sets `document.documentElement.dataset.theme`; exports `{ theme: Theme, toggleTheme: () => void }`) and `frontend/src/app/providers/ThemeProvider.tsx` (calls `useTheme` on mount to hydrate theme before first paint, wraps children)
- [x] T141 [P] [US5] Create `frontend/src/shared/ui/ThemeToggle.tsx` (shadcn/ui `Button variant="ghost" size="icon"` — shows `<Sun>` icon in dark mode, `<Moon>` in light mode from lucide-react; calls `toggleTheme()` on click; add `aria-label`)
- [x] T142 [P] Create `frontend/src/shared/ui/StatusBadge.tsx` (variant prop: `'active'|'suspended'|'banned'|'approved'|'pending'|'rejected'`; renders shadcn/ui `Badge` with matching color — active=green, suspended=yellow, banned=red, approved=green, pending=blue, rejected=red; exports `StatusBadge`)
- [x] T143 [P] Create `frontend/src/shared/ui/BreadcrumbNav.tsx` (accepts `items: BreadcrumbItem[]` prop from `data-model.md`; renders shadcn/ui `Breadcrumb` with `<BreadcrumbItem>`, `<BreadcrumbLink href>` for all but last, `<BreadcrumbPage>` for last; separator `/`)
- [x] T144 [P] Create `frontend/src/shared/ui/ConfirmDialog.tsx` (shadcn/ui `AlertDialog`; props: `open`, `onConfirm`, `onCancel`, `title`, `description`, `confirmLabel?`, `confirmVariant?: 'default'|'destructive'`; used for Maintenance Mode enable + role delete)
- [x] T145 [P] Update `frontend/src/shared/ui/DataTable.tsx` (exists from T118 spec 001): add optional `searchPlaceholder` prop + search `Input` slot above table; add optional `actionColumn` slot for eye icon + three-dot menu per row; ensure `EmptyState` renders when `data.length === 0` with "Chưa có dữ liệu" message and optional CTA button)
- [x] T146 Create `frontend/src/widgets/AppShell/AdminSidebar.tsx` (fixed 240px sidebar; top: logo block "Core Platform / Enterprise SaaS"; nav section with `<Can>`-guarded items: Dashboard (`LayoutDashboard`), Users (`Users`, permission `user.view.all`), Roles (`Shield`, permission `role.view`), Settings (`Settings`, permission `settings.view`); active item highlighted blue; bottom: logged-in user avatar + name + email from `useAuth()`; on tablet collapse to 48px icon-only with tooltip)
- [x] T147 Update `frontend/src/widgets/AppShell/AdminShell.tsx` (replace stub from T118): compose `AdminSidebar` + main content area; pass `<BreadcrumbNav>` items via context or prop; ensure `ThemeProvider` wraps the shell; responsive: sidebar collapses on `< 1024px`)
- [x] T148 Update `frontend/src/widgets/AppShell/Header.tsx` (add `<ThemeToggle>` button; add `<Bell>` icon with red badge for unread notification count from `GET /api/v1/notifications` unread count; add avatar dropdown: user name + email at top, divider, "Hồ sơ" link → `/profile`, "Đăng xuất" button → `POST /api/v1/auth/logout` → clear Zustand store → redirect `/login`)

**Checkpoint**: Run `npm run dev -w frontend` → navigate to `/dashboard` (logged in) → sidebar visible with correct nav items → Light/Dark toggle switches theme → breadcrumb renders.

---

## Phase 2: Entity Types & API Hooks (Blocking — needed by all stories)

**Purpose**: TypeScript types and TanStack Query hooks for all entities. No UI — pure data layer.

- [x] T149 [P] Create `frontend/src/entities/user/user.types.ts` (exact types from `specs/002-frontend-ui-design/data-model.md`: `UserStatus`, `UserProfile`, `UserSummary`, `CreateUserDto`, `UpdateUserDto`) and `frontend/src/entities/user/user.api.ts` (TanStack Query hooks: `useUsers(params: PaginationParams)` → `GET /api/v1/users?page&size&search`; `useUser(id)` → `GET /api/v1/users/:id`; `useCreateUser()` → `POST /api/v1/users`; `useUpdateUser(id)` → `PATCH /api/v1/users/:id`; `useUpdateUserStatus(id)` → `PATCH /api/v1/users/:id/status`; all use `queryClient` from TanStack, cache keys: `['users']` list, `['users', id]` detail; invalidate `['users']` on create/update)
- [x] T150 [P] Create `frontend/src/entities/role/role.types.ts` (`Permission`, `PermissionGroup`, `RoleSummary`, `Role`, `CreateRoleDto`, `UpdateRoleDto`, `AssignPermissionsDto` from data-model.md) and `frontend/src/entities/role/role.api.ts` (hooks: `useRoles()` → `GET /api/v1/roles`; `useRole(id)` → `GET /api/v1/roles/:id`; `usePermissions()` → `GET /api/v1/permissions` staleTime 5min; `useCreateRole()` → `POST /api/v1/roles`; `useUpdateRole(id)` → `PATCH /api/v1/roles/:id`; `useDeleteRole(id)` → `DELETE /api/v1/roles/:id`; `useAssignPermissions(roleId)` → `POST /api/v1/roles/:id/permissions`; invalidate `['roles']` on mutations)
- [x] T151 [P] Create `frontend/src/entities/settings/settings.types.ts` (`SettingType`, `Setting`, `SettingGroup`, `NotificationPreference` from data-model.md) and `frontend/src/entities/settings/settings.api.ts` (hooks: `useSettings()` → `GET /api/v1/settings` grouped by category staleTime 60s; `usePublicSettings()` → `GET /api/v1/settings/public` no auth staleTime 5min; `useUpdateSetting()` → `PATCH /api/v1/settings/:key` invalidate `['settings']`)

**Checkpoint**: TypeScript compiles with no errors (`npm run typecheck -w frontend`).

---

## Phase 3: User Story 1 — Đăng nhập & Đăng ký (Priority: P1)

**Goal**: Login tab/register tab card with email+password + Google + Facebook OAuth buttons.

**Independent Test**: Open `/login` → tab "Đăng nhập" visible → enter valid credentials → redirected to `/dashboard`. Click "Đăng ký" tab → fill form → success toast → verify email message. Click "Tiếp tục với Google" → browser redirects to Google (OAuth flow — requires env vars set per quickstart.md).

- [x] T152 [P] [US1] Create `frontend/src/features/auth/SocialLoginButtons.tsx` (`<a href="/api/v1/auth/google">` styled as shadcn/ui `Button variant="outline"` with Google SVG logo + "Tiếp tục với Google" text; `<a href="/api/v1/auth/facebook">` as `Button variant="default" className="bg-[#1877F2]"` with Facebook icon + "Tiếp tục với Facebook"; note: MUST be `<a>` not `<button>` for browser redirect, NOT fetch call)
- [x] T153 [US1] Update `frontend/src/pages/LoginPage.tsx` (replace existing form with tabbed card layout matching mockup `ng_nh_p_ng_k_enterprise_saas/screen.png`: centered card on `bg-slate-100` full page; shadcn/ui `Tabs` with "Đăng nhập" and "Đăng ký"; Login tab: email field with `<Mail>` icon, password field with `<Lock>` icon + toggle show/hide, "Quên mật khẩu?" link inline, "Ghi nhớ đăng nhập" checkbox, primary "Đăng nhập →" button; divider "Hoặc đăng nhập bằng"; `<SocialLoginButtons>`; Register tab: firstName, lastName, email, password fields + "Đăng ký" button; all forms use RHF + Zod schemas from data-model.md `loginSchema` / `registerSchema`)
- [x] T154 [P] [US1] Create `frontend/src/pages/OAuthCallbackPage.tsx` (reads `new URLSearchParams(location.search).get('access_token')`; if found: calls `useAuth().setToken(token)` then `navigate('/')`; if `?error=oauth_failed`: calls `navigate('/login?error=oauth_failed')`; shows `<LoadingSpinner>` during; add `?error=oauth_failed` detection to `LoginPage.tsx` to display shadcn/ui `toast({ variant: 'destructive', title: 'Đăng nhập thất bại' })`)
- [x] T155 [US1] Update `frontend/src/app/router.tsx`: add `<Route path="/auth/callback" element={<PublicRoute><OAuthCallbackPage /></PublicRoute>} />`; add query param check on `/login` to show error toast from `?error=oauth_failed`

**Checkpoint**: `npm run dev` → `/login` renders tab card + social buttons → form validation works → successful login redirects to `/dashboard`.

---

## Phase 4: User Story 2 — Quản lý người dùng (Priority: P1)

**Goal**: Full user management: list with search/filter/pagination, create user form, edit user form with reset link.

**Independent Test**: Login as admin → `/users` → UserTable renders with search → click "+ Tạo mới" → fill CreateUserForm (3 sections) → submit → new user appears in list → click eye icon → EditUserForm loads with existing data → click "Send Reset Link" → success toast.

- [x] T156 [P] [US2] Create `frontend/src/features/user-management/UserStatusBadge.tsx` (thin wrapper around `<StatusBadge>` with `UserStatus` type; maps active→green, suspended→yellow, banned→red)
- [x] T157 [US2] Create `frontend/src/features/user-management/UserTable.tsx` (uses `useUsers(params)` hook + `<DataTable>` with columns: STT (row number), Tên hiển thị (with avatar `<Avatar>` from shadcn/ui), Email, Role (first role name), Trạng thái (`<UserStatusBadge>`), Ngày tạo (date-fns `format`), Actions (eye icon → `navigate('/users/:id')`, three-dot `<DropdownMenu>` with "Chỉnh sửa" + "Vô hiệu hóa"); search input calls `setParams({...params, search, page: 1})`; pagination with "Hiển thị N" select + "Trên tổng X" label + page controls)
- [x] T158 [P] [US2] Create `frontend/src/features/user-management/CreateUserForm.tsx` (RHF + `createUserSchema` from data-model.md; 3 shadcn/ui `Card` sections: "Thông tin cá nhân" (firstName, lastName, email fields), "Chi tiết tài khoản" (username optional, temporaryPassword with helper "User sẽ được yêu cầu đổi mật khẩu lần đăng nhập đầu tiên"), "Quyền truy cập" (System Role `<Select>` from `useRoles()` data, Active Status `<Switch>`); "Hủy" + "Tạo người dùng" buttons; on submit: `useCreateUser().mutate()` → success toast + `navigate('/users')`)
- [x] T159 [P] [US2] Create `frontend/src/features/user-management/EditUserForm.tsx` (loads user via `useUser(id)`; RHF pre-filled; same sections as CreateUserForm but: email field `readOnly` + lock icon (managed externally), Security section with "Đặt lại mật khẩu" card + "Gửi link đặt lại" button (`POST /api/v1/auth/forgot-password` with user email → success toast); on save: `useUpdateUser(id).mutate()` → success toast; shows user avatar + displayName + title at top of form like mockup `c_p_nh_t_ng_i_d_ng_enterprise_saas/screen.png`)
- [x] T160 [US2] Create `frontend/src/pages/UsersPage.tsx` (breadcrumb: Dashboard / Người dùng; `<PageHeader>` with "+ Tạo mới" button → `navigate('/users/new')`; renders `<UserTable>`), `frontend/src/pages/CreateUserPage.tsx` (breadcrumb: Người dùng / Tạo mới; renders `<CreateUserForm>`), `frontend/src/pages/EditUserPage.tsx` (breadcrumb: Người dùng / Chỉnh sửa; reads `:id` from params; renders `<EditUserForm id={id}>`); update `router.tsx` to add all 3 routes with `requirePermission` guards per plan.md route table

**Checkpoint**: `/users` → UserTable with real API data → pagination works → create + edit flows complete without console errors.

---

## Phase 5: User Story 3 — Quản lý vai trò & phân quyền (Priority: P2)

**Goal**: Role list, create/edit role form, permission matrix grouped by module.

**Independent Test**: Login as admin → `/roles` → list shows system roles (locked) + custom roles → click "+ Tạo mới" → RoleForm → select permissions from PermissionMatrix → submit → role appears in list. Try to delete ADMIN role → blocked.

- [x] T161 [US3] Create `frontend/src/features/role-management/RoleTable.tsx` (uses `useRoles()`; columns: Tên vai trò, Mô tả, Số quyền, Loại (system badge for `isSystem: true` with lock icon), Hành động (edit button; delete button disabled + tooltip "Không thể xóa role hệ thống" for system roles, `<ConfirmDialog>` for custom roles); row click → `navigate('/roles/:id')`)
- [x] T162 [US3] Create `frontend/src/features/role-management/PermissionMatrix.tsx` (uses `usePermissions()`; groups permissions by `permission.module`; renders one `<Card>` per module with module name as title; checkboxes per permission showing `permission.description`; accepts `value: string[]` (selected permissionIds) + `onChange: (ids: string[]) => void`; "Chọn tất cả" toggle per module group)
- [x] T163 [US3] Create `frontend/src/features/role-management/RoleForm.tsx` (RHF + `createRoleSchema`; fields: code (UPPER_SNAKE pattern validated), name, description; then `<PermissionMatrix>` for permissionIds; "Hủy" + "Lưu vai trò" buttons; on create: `useCreateRole().mutate()` → `navigate('/roles')`; on edit: `useUpdateRole(id).mutate()` then `useAssignPermissions(id).mutate()`)
- [x] T164 [US3] Create `frontend/src/pages/RolesPage.tsx` (breadcrumb: Dashboard / Vai trò; `<PageHeader>` with "+ Tạo mới" → `navigate('/roles/new')`; renders `<RoleTable>`), `frontend/src/pages/CreateRolePage.tsx` (breadcrumb: Vai trò / Tạo mới; renders `<RoleForm mode="create">`), `frontend/src/pages/EditRolePage.tsx` (breadcrumb: Vai trò / Chỉnh sửa; loads role via `useRole(id)`; renders `<RoleForm mode="edit" role={role}>`); update `router.tsx`

**Checkpoint**: `/roles` → system roles locked → create custom role with 3 permissions → role appears → edit permissions → delete custom role via confirm dialog → confirm cancels properly.

---

## Phase 6: User Story 4 — Cài đặt hệ thống (Priority: P2)

**Goal**: System settings (General/Localization/Security/Maintenance) + Notification preferences with auto-save toggles.

**Independent Test**: Login as admin → `/settings/system` → left sub-nav shows General (active), Localization, Security, Maintenance → change Site Name → "Lưu cấu hình" → toast success → upload logo → preview shows → toggle Maintenance Mode → ConfirmDialog appears. Navigate to "Thông báo" tab → toggle Email for System Errors → saves automatically → reload → toggle persists.

- [x] T165 [P] [US4] Create `frontend/src/features/settings/SettingsSubNav.tsx` (vertical nav list inside a `<Card>` 240px; items: General (`<Settings2>`), Localization (`<Globe>`), Security (`<ShieldCheck>`), Maintenance (`<Wrench>`) for system settings page; items: Profile Details, Security & Passwords, Notifications (`<Bell>`, active), API Integrations for notification page; accepts `activeItem` prop + `onSelect`; highlights active with blue bg)
- [x] T166 [US4] Create `frontend/src/features/settings/LogoUpload.tsx` (shadcn/ui file input button "Change Logo" → accepts SVG/PNG/JPG/GIF; on file selected: validate type + dimensions (max 800×400px); call `POST /api/v1/files/upload` via Axios multipart; on success: update logo preview; "Remove" link calls `useUpdateSetting().mutate({ key: 'app.logo', value: null })`; show current logo preview or placeholder icon while empty)
- [x] T167 [US4] Create `frontend/src/features/settings/SystemSettingsForm.tsx` (uses `useSettings()` filtered to `group: 'general'`; General tab: Site Name `<Input>` (key `app.name`), `<LogoUpload>` (key `app.logo`), Maintenance Mode `<Switch>` (key `app.maintenance`) — opens `<ConfirmDialog>` before enabling with warning "Người dùng sẽ không thể truy cập"; "Discard Changes" resets form to original values; "Save Configuration" → `useUpdateSetting().mutate()` for each changed key → success toast; Localization/Security/Maintenance tabs: stub "Coming soon" for v1)
- [x] T168 [US4] Create `frontend/src/features/settings/NotificationToggles.tsx` (groups events: System Events (System Errors & Outages key `notify.system.errors`, Scheduled Maintenance key `notify.system.maintenance`), User Activity (New User Registrations key `notify.user.registered`); per event: 4 channel toggles (Email `<Mail>`, Calendar `<Calendar>`, SMS `<MessageSquare>`, Push `<Smartphone>`) as `<Switch>`; on toggle change: debounce 500ms then `useUpdateSetting().mutate()` → subtle loading state on toggle; shows "Đã lưu" checkmark on success)
- [x] T169 [US4] Create `frontend/src/pages/SettingsSystemPage.tsx` (breadcrumb: Dashboard / Cài đặt / Hệ thống; 2-col layout: left `<SettingsSubNav activeItem="general">` (240px) + right `<SystemSettingsForm>`; sub-nav selection changes right content without route change) and `frontend/src/pages/SettingsNotificationsPage.tsx` (breadcrumb: Dashboard / Cài đặt / Thông báo; left `<SettingsSubNav activeItem="notifications">` + right `<NotificationToggles>`); update `router.tsx` with both routes + `requirePermission` guards

**Checkpoint**: `/settings/system` → change + save Site Name → toast success → upload logo → preview → Maintenance toggle → confirm dialog → `/settings/notifications` → toggle Email for any event → saves automatically → reload → state persists.

---

## Phase 7: User Story 5 — Light/Dark Mode (Priority: P3)

**Note**: Core theme infrastructure was built in Phase 1 (T139–T141). This phase wires it into the full app and verifies persistence.

**Goal**: Theme toggle in Header works across all pages; theme persists after reload; auto-detects OS preference on first visit.

**Independent Test**: Open app → check if OS dark mode → app matches. Toggle `ThemeToggle` in header → all pages switch instantly, no flash. Reload → theme persists. Open new tab → same theme.

- [x] T170 [US5] Wire `ThemeProvider` into `frontend/src/app/providers/index.tsx` (or wrap root in `main.tsx` after `QueryClientProvider`); verify `ThemeToggle` in `Header.tsx` calls `toggleTheme()` correctly; test: manually set `localStorage('app-theme', 'dark')` + reload → dark mode active; test: remove localStorage → reload → OS preference applied; fix any flash-of-wrong-theme by ensuring ThemeProvider runs before first paint (add `data-theme` to `index.html` via inline script if needed)

**Checkpoint**: Toggle theme → instant switch → reload → theme persists → incognito with OS dark → app opens dark.

---

## Phase 8: Dashboard & Router Completion

**Purpose**: Dashboard landing page + finalize all routes.

- [x] T171 Create `frontend/src/pages/DashboardPage.tsx` (breadcrumb: Dashboard; welcome card: "Chào mừng, {user.firstName}!" heading + subtitle "Quản trị hệ thống Enterprise SaaS"; 3 stat cards using TanStack Query: Total Users (GET /api/v1/users with size=1 → meta.total), Total Roles (GET /api/v1/roles → length), Active Sessions placeholder; each stat card: icon + label + number + `<LoadingSpinner>` while loading; uses shadcn/ui `Card`; layout: 3-col grid on desktop, 1-col on tablet)
- [x] T172 Finalize `frontend/src/app/router.tsx`: ensure ALL routes from plan.md route table are registered — `/`, `/dashboard`, `/users`, `/users/new`, `/users/:id`, `/roles`, `/roles/new`, `/roles/:id`, `/settings/system`, `/settings/notifications`, `/auth/callback`, `/login`, `*` (NotFound); verify `ProtectedRoute` wraps all auth-required routes; verify `requirePermission(code)` guard redirects to `/403` when missing permission; add a simple `frontend/src/pages/NotFoundPage.tsx` and `frontend/src/pages/ForbiddenPage.tsx` if not already present from spec 001

**Checkpoint**: Navigate to each route manually → correct page renders → unauthenticated → redirect to `/login` → missing permission → redirect to `/403`.

---

## Phase 9: Polish & Tests

**Purpose**: Vitest unit tests for critical components + Playwright E2E for key user flows.

- [x] T173 [P] Write Vitest unit tests at `frontend/tests/unit/CreateUserForm.test.tsx` (render form → submit without required fields → validation errors appear per field; fill all valid fields → submit → `useCreateUser` mock called with correct DTO; password field toggle shows/hides text) and `frontend/tests/unit/PermissionMatrix.test.tsx` (renders permissions grouped by module; checking one → updates value array; "Chọn tất cả" selects all in group)
- [x] T174 [P] Write Playwright E2E tests at `frontend/tests/e2e/ui-flows.spec.ts`: (1) Login flow: navigate `/login` → enter valid credentials → assert redirect to `/dashboard` → assert user name in header avatar; (2) Create user flow: login as admin → `/users/new` → fill form → submit → assert new user in `/users` table; (3) Theme toggle: toggle from light to dark → assert `document.documentElement.dataset.theme === 'dark'` → reload → assert still dark

**Checkpoint**: `npm run test -w frontend` → all unit tests pass. `npm run test:e2e -w frontend` (with backend running) → all 3 E2E specs pass.

---

## Phase 10: Backend Media Patch (Prerequisite — phải xong trước Phase 11)

**Purpose**: Bổ sung API list/update/delete file và folder management vào backend. Không breaking thay đổi với API cũ.

**⚠️ CRITICAL**: Phase 11 KHÔNG thể bắt đầu cho đến khi T175–T180 hoàn thành.

- [x] T175 Thêm `folderId String?` vào `File` model trong `backend/prisma/schema.prisma` với relation `folder Folder? @relation("FolderFiles", fields: [folderId], references: [id])`; thêm model `Folder` (`id String @id @default(uuid())`, `name String`, `parentId String?`, tự quan hệ `parent Folder? @relation("FolderTree", fields: [parentId], references: [id])`, `children Folder[] @relation("FolderTree")`, `files File[] @relation("FolderFiles")`, `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`, `deletedAt DateTime?`, `@@map("tbl_folders")`); chạy `npx prisma migrate dev --name add_folders_and_file_folder_fk`
- [x] T176 [P] Cập nhật `backend/src/modules/storage/storage.repository.ts`: thêm `findFiles(params: { page: number; size: number; search?: string; mimeType?: string; folderId?: string | null })` trả về `Promise<{ data: FileMeta[]; total: number }>` (dùng `prisma.file.findMany` + `prisma.file.count` với `where: { deletedAt: null, ...(search → originalName contains), ...(mimeType), ...(folderId !== undefined → folderId filter) }`); thêm `updateFileMeta(id: string, data: { originalName?: string; folderId?: string | null })` → `Promise<FileMeta>`
- [x] T177 [P] Cập nhật `backend/src/modules/storage/storage.service.ts`: thêm `listFiles(params)` gọi `storageRepo.findFiles`; thêm `updateFileMeta(id, data)` validate + gọi repo; expose `deleteFile` service đã có; cập nhật `backend/src/modules/storage/storage.controller.ts`: thêm `listFiles(req, res, next)` (parse query params → gọi service → `res.json(success({ data, meta: { page, size, total } }))`), `updateFile(req, res, next)` (body: `{ originalName?, folderId? }` → service → `res.json(success(file))`), `deleteFile(req, res, next)` (params.id → service → `res.status(204).send()`); cập nhật `backend/src/modules/storage/storage.routes.ts`: thêm `storageRouter.get('/', authMiddleware, requirePermission('storage.list'), listFiles)`, `storageRouter.patch('/:id', authMiddleware, requirePermission('storage.manage'), updateFile)`, `storageRouter.delete('/:id', authMiddleware, requirePermission('storage.manage'), deleteFile)`
- [x] T178 [P] Tạo `backend/src/modules/storage/folder/folder.types.ts` (`FolderNode { id, name, parentId, fileCount, createdAt }`, `CreateFolderDto { name, parentId? }`, `UpdateFolderDto { name }`); `folder.repository.ts` (`findFolders(parentId?: string | null)` → `FolderNode[]` dùng `prisma.folder.findMany({ where: { parentId: parentId ?? null, deletedAt: null } })` + `_count files` để lấy fileCount; `createFolder(dto)`, `updateFolder(id, dto)`, `softDeleteFolder(id)` — khi xóa: `prisma.file.updateMany({ where: { folderId: id }, data: { folderId: null } })` trước khi soft delete folder); `folder.service.ts` (validate tên không trùng trong cùng parentId, gọi repo); `folder.controller.ts` (listFolders, createFolder, updateFolder, deleteFolder — 204 cho delete); `folder.routes.ts` (`Router()` với GET `/`, POST `/`, PATCH `/:id`, DELETE `/:id` — tất cả require `authMiddleware`; GET cần `storage.list`, còn lại cần `storage.manage`)
- [x] T179 [P] Cập nhật `backend/src/config/env.config.ts`: trong `envSchema` thêm `STORAGE_ENDPOINT: z.string().optional()`, `STORAGE_BUCKET: z.string().default('')`, `STORAGE_ACCESS_KEY: z.string().optional()`, `STORAGE_SECRET_KEY: z.string().optional()`; trong `config.storage` thêm `endpoint: parsed.data.STORAGE_ENDPOINT`, `bucket: parsed.data.STORAGE_BUCKET`, `accessKey: parsed.data.STORAGE_ACCESS_KEY`, `secretKey: parsed.data.STORAGE_SECRET_KEY`; cập nhật `backend/src/modules/storage/adapters/s3.adapter.ts`: trong constructor đọc `process.env['STORAGE_ENDPOINT']` → nếu có thì `clientConfig.endpoint = endpoint` và `clientConfig.forcePathStyle = true`; đọc `STORAGE_ACCESS_KEY` và `STORAGE_SECRET_KEY` → nếu có thì `clientConfig.credentials = { accessKeyId, secretAccessKey }`; thay `process.env['AWS_BUCKET']` bằng `config.storage.bucket || process.env['AWS_BUCKET'] || ''`; cập nhật `storage.service.ts` hàm `getAdapter()` case `'s3'` dùng `config.storage.bucket` thay vì hardcode `process.env['AWS_BUCKET']`
- [x] T180 Update permissions seed (file `backend/prisma/seed.ts` hoặc `backend/src/modules/auth/rbac/rbac.seed.ts` tuỳ theo codebase): thêm 2 permissions `{ code: 'storage.list', module: 'storage', action: 'list', description: 'Xem danh sách file' }` và `{ code: 'storage.manage', module: 'storage', action: 'manage', description: 'Quản lý file và thư mục (rename, delete, move)' }`; gán cả 2 vào role ADMIN và SUPER_ADMIN; đăng ký `folderRouter` trong `backend/src/app.ts`: `app.use('/api/v1/folders', folderRouter)`; chạy `npm run seed` để verify

**Checkpoint**: `curl -H "Authorization: Bearer <admin_token>" http://localhost:3000/api/v1/files` → `{"success":true,"data":[],"meta":{"page":1,"size":20,"total":0}}`. `curl -X POST http://localhost:3000/api/v1/folders -H "Content-Type: application/json" -H "Authorization: Bearer <admin_token>" -d '{"name":"Test Folder"}'` → `{"success":true,"data":{"id":"...","name":"Test Folder"}}`.

---

## Phase 11: Media Library Frontend (Priority: P2)

**Purpose**: Trang quản lý đa phương tiện CMS-style tại `/media`.

**Depends on**: Phase 10 (T175–T180) DONE ✅ + Phase 1 (Foundation) DONE ✅ + Phase 2 (Entities) DONE ✅.

**Independent Test**: Login admin → `/media` → tạo folder "Ảnh test" → upload 2 file PNG → xem preview ảnh → đổi tên 1 file → move file kia sang folder → xóa 1 file → xóa folder rỗng → search theo tên.

- [x] T18X [P] [US6] Tạo `frontend/src/entities/file/file.types.ts` (FileCategory, FileMeta, FileFilterParams, UpdateFileDto theo data-model.md) và `frontend/src/entities/file/file.api.ts` (TanStack Query hooks: `useFiles(params: FileFilterParams)` → `GET /api/v1/files?page&size&search&mimeType&folderId` → `PaginatedResult<FileMeta>` staleTime 30s; `useFile(id)` → `GET /api/v1/files/:id`; `useUploadFile()` → `POST /api/v1/files/upload` multipart — gọi qua `apiClient.post('/files/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress })`; `useUpdateFile(id)` → `PATCH /api/v1/files/:id`; `useDeleteFile(id)` → `DELETE /api/v1/files/:id` — cache keys: `['files', params]` list, `['files', id]` detail; invalidate `['files']` on mutations)
- [x] T18X [P] [US6] Tạo `frontend/src/entities/folder/folder.types.ts` (Folder, CreateFolderDto, UpdateFolderDto theo data-model.md) và `frontend/src/entities/folder/folder.api.ts` (hooks: `useFolders(parentId?: string | null)` → `GET /api/v1/folders?parentId=...` → `Folder[]` staleTime 60s; `useCreateFolder()` → `POST /api/v1/folders`; `useUpdateFolder(id)` → `PATCH /api/v1/folders/:id`; `useDeleteFolder(id)` → `DELETE /api/v1/folders/:id` — cache key `['folders', parentId ?? 'root']`; invalidate `['folders']` on mutations)
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/FileUploader.tsx` (nhận props: `folderId: string | null`, `accept?: string` (default tất cả MIME cho phép), `onComplete: (files: FileMeta[]) => void`; render: drop zone `div` nhận `onDragOver`+`onDrop`, có nút "Chọn file" `<input type="file" multiple accept>`; khi files được chọn/drop: validate từng file (type check, size < 10MB) → reject ngay với toast nếu invalid; valid files: hiển thị list `{ name, progress: 0..100, status: 'uploading'|'done'|'error' }`; mỗi file gọi `apiClient.post('/files/upload', fd, { onUploadProgress })` riêng lẻ; progress update per file qua `useState`; khi tất cả done → `onComplete(successFiles)`)
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/FolderTree.tsx` (nhận props: `folders: Folder[]`, `activeFolderId: string | null`, `onSelect: (id: string | null) => void`, `onRename: (folder: Folder) => void`, `onDelete: (folder: Folder) => void`; render: item "Tất cả file" (icon `<LayoutGrid>`) luôn ở trên; mỗi folder: `<button>` với `<Folder>` icon + tên + badge fileCount; active item bg-blue-50 text-blue-700; `<DropdownMenu>` 3-dot per folder: "Đổi tên" → `onRename(folder)`, "Xóa" → `onDelete(folder)` với `<ConfirmDialog>` xác nhận; khi folder có fileCount > 0 → dialog cảnh báo "Xóa folder sẽ chuyển X file về thư mục gốc")
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/FolderCreateModal.tsx` (shadcn/ui `<Dialog>`; props: `parentId: string | null`, `open: boolean`, `onClose: () => void`; form RHF + `createFolderSchema`; 1 field `<Input placeholder="Tên thư mục">`; submit: `useCreateFolder().mutate({ name, parentId })` → toast "Tạo thư mục thành công" + `onClose()`; loading state trên nút "Tạo thư mục"; Cancel button gọi `onClose()`)
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/FileCard.tsx` (props: `file: FileMeta`, `onPreview`, `onRename`, `onMove`, `onDelete`; layout: card 160px width; phần trên (120px): nếu MIME image/* → `<img src={file.publicUrl ?? ''} className="object-cover w-full h-full rounded-t">` fallback icon khi publicUrl null; nếu không phải image → icon lớn trung tâm màu theo MIME (xanh lá `<FileSpreadsheet>` cho excel, xanh dương `<FileText>` cho word/pptx, đỏ `<FilePdf>` cho pdf, xám `<FileText>` cho txt/csv); phần dưới (40px): tên file `<p className="truncate text-sm">` + kích thước bytes format; hover state: ring-2 ring-blue-500; `<DropdownMenu>` 3-dot absolute top-right: Xem trước, Đổi tên, Di chuyển, Sao chép link (`navigator.clipboard.writeText(file.publicUrl)`), Xóa — Xóa mở `<ConfirmDialog>` trước khi gọi `onDelete`)
- [x] T18X [US6] Tạo `frontend/src/features/media-library/MediaGrid.tsx` (props: `files: FileMeta[]`, `isLoading: boolean`, `onPreview`, `onRename`, `onMove`, `onDelete`; loading: render 12 `<Skeleton className="w-40 h-44 rounded">` trong grid; rỗng: `<EmptyState icon={<Images>} title="Chưa có file nào" description="Kéo thả hoặc bấm Upload để thêm file">` với CTA; layout: `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4`; render `<FileCard>` per file truyền đầy đủ handlers)
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/MediaList.tsx` (props giống MediaGrid; render `<DataTable>` (from shared/ui) với columns: `{ key: 'icon', render: MIME icon 16px }`, `{ key: 'originalName', label: 'Tên file', render: button onClick → onPreview }`, `{ key: 'mimeType', label: 'Loại', render: readable label như "Hình ảnh PNG" }`, `{ key: 'sizeBytes', label: 'Kích thước', render: formatBytes(n) }`, `{ key: 'createdAt', label: 'Ngày upload', render: date-fns format 'dd/MM/yyyy HH:mm' }`, `{ key: 'uploadedBy', label: 'Người upload' }`, `{ key: 'actions', render: 3-dot menu giống FileCard }`; loading: skeleton rows; rỗng: EmptyState)
- [x] T18X [P] [US6] Tạo `frontend/src/features/media-library/MediaFilters.tsx` (props: `params: FileFilterParams`, `viewMode: 'grid'|'list'`, `onParamsChange: (p: FileFilterParams) => void`, `onViewModeChange: (m: 'grid'|'list') => void`; render hàng ngang: `<Input placeholder="Tìm kiếm file..." className="w-64">` debounce 300ms → `onParamsChange({...params, search: v, page: 1})`; `<Tabs value={params.category ?? 'all'} onValueChange={v => onParamsChange({...params, category: v, page: 1})}><TabsList><TabsTrigger value="all">Tất cả</TabsTrigger><TabsTrigger value="image">Hình ảnh</TabsTrigger><TabsTrigger value="document">Tài liệu</TabsTrigger></TabsList></Tabs>`; `<ToggleGroup type="single" value={viewMode} onValueChange={onViewModeChange}><ToggleGroupItem value="grid"><Grid2X2 size={16}></ToggleGroupItem><ToggleGroupItem value="list"><List size={16}></ToggleGroupItem></ToggleGroup>`)
- [x] T19X [P] [US6] Tạo `frontend/src/features/media-library/FilePreviewModal.tsx` (shadcn/ui `<Dialog className="max-w-4xl w-full">`; props: `file: FileMeta | null`, `open: boolean`, `onClose: () => void`; khi không có file: null; body: nếu `file.mimeType.startsWith('image/')` → `<img src={file.publicUrl} className="max-h-[70vh] w-full object-contain rounded">` + section metadata bên dưới; nếu không phải image → icon lớn (64px) + card metadata; metadata: tên file, loại MIME readable, kích thước, ngày upload `format(date, 'dd/MM/yyyy HH:mm')`, người upload; footer: `<Button asChild><a href={file.publicUrl} download={file.originalName}>Tải xuống</a></Button>` + `<Button variant="outline" onClick={onClose}>Đóng</Button>`)
- [x] T19X [P] [US6] Tạo `frontend/src/features/media-library/FileRenameInline.tsx` (props: `file: FileMeta`, `onDone: (newName: string) => void`, `onCancel: () => void`; render `<Input defaultValue={file.originalName} autoFocus className="h-7 text-sm">`; `onKeyDown`: Enter → validate `renameFileSchema` → nếu valid gọi `useUpdateFile(file.id).mutate({ originalName: value })` → `onDone(value)`; Escape → `onCancel()`; `onBlur` → `onCancel()`; inline error text bên dưới nếu validation fail)
- [x] T19X [P] [US6] Tạo `frontend/src/features/media-library/FileMoveModal.tsx` (shadcn/ui `<Dialog>`; props: `file: FileMeta | null`, `open: boolean`, `onClose: () => void`; body: `useFolders()` → render radio list: item "Thư mục gốc" (value=null) + mỗi folder; `<RadioGroup value={selectedId} onValueChange={setSelectedId}>`; submit: `useUpdateFile(file.id).mutate({ folderId: selectedId })` → toast "Di chuyển thành công" + `onClose()`; disable submit nếu `selectedId === file.folderId` — không move về chỗ cũ)
- [x] T19X [US6] Tạo `frontend/src/pages/MediaLibraryPage.tsx` (breadcrumb: Dashboard / Phương tiện; layout: `flex h-[calc(100vh-64px)]`; `<aside className="w-60 border-r p-4 flex flex-col gap-2">`: tiêu đề "Thư mục" + nút `<Button size="sm" onClick={() => setShowFolderCreate(true)}>+ Thư mục mới</Button>` (guard `<Can permission="storage.manage">`); `<FolderTree folders={folders} activeFolderId={activeFolderId} onSelect={(id) => { setActiveFolderId(id); setParams({...params, folderId: id, page: 1}); }}>` + `<FolderCreateModal>`; `<main className="flex-1 flex flex-col p-6 gap-4">`: breadcrumb path hiển thị tên folder hiện tại; `<div className="flex items-center justify-between">`: `<MediaFilters>` + `<Can permission="storage.upload"><Button onClick={() => setShowUploader(true)}>+ Upload</Button></Can>`; `<FileUploader>` hiển thị khi showUploader=true hoặc khi drag vào trang; điều kiện render `<MediaGrid>` hoặc `<MediaList>` theo viewMode; `<Pagination>` với page controls; state: `activeFolderId`, `params`, `viewMode` (localStorage), `previewFile`, `renameFile`, `moveFile`, `showFolderCreate`, `showUploader`; khi `useDeleteFolder` gọi → invalidate và nếu `activeFolderId === deletedId` reset về null)
- [x] T19X [US6] Update `frontend/src/widgets/AppShell/AdminSidebar.tsx`: thêm nav item `{ label: 'Phương tiện', href: '/media', icon: <Images size={18}>, permission: 'storage.list' }` vào danh sách nav items — chèn sau "Người dùng" (Users); import `Images` từ `lucide-react`; đảm bảo item được guard bằng `<Can permission="storage.list">` giống các item khác
- [x] T19X [US6] Update `frontend/src/app/router.tsx`: thêm route `<Route path="/media" element={<ProtectedRoute requirePermission="storage.list"><MediaLibraryPage /></ProtectedRoute>} />`; import `MediaLibraryPage`; cập nhật breadcrumb route config thêm `{ path: '/media', label: 'Phương tiện' }`
- [x] T19X [US6] Refactor `frontend/src/features/settings/LogoUpload.tsx`: thay internal `axios.post('/files/upload', ...)` bằng gọi `useUploadFile()` mutation từ `frontend/src/entities/file/file.api.ts`; giữ nguyên: props, preview logic, "Remove" button logic, client-side validation ảnh (SVG/PNG/JPG/GIF, max 800×400px); chỉ thay phần gọi API upload để reuse hook đã có
- [x] T19X [P] [US6] Viết Vitest unit tests tại `frontend/tests/unit/FileUploader.test.tsx`: (1) render → drag event với file PNG 1MB → file xuất hiện trong danh sách upload; (2) drag file .exe → toast error "Định dạng không được hỗ trợ", không xuất hiện trong list; (3) drag file PNG 15MB → toast error "File vượt quá 10MB"; và `frontend/tests/unit/FolderTree.test.tsx`: (1) render danh sách folders → mỗi folder hiển thị tên + fileCount; (2) click folder → `onSelect` được gọi với đúng id; (3) click "Tất cả file" → `onSelect(null)` được gọi
- [x] T19X [P] [US6] Viết Playwright E2E tests tại `frontend/tests/e2e/media-library.spec.ts`: (1) login admin → navigate `/media` → assert `FolderTree` sidebar và grid area visible; (2) click "+ Thư mục mới" → nhập "E2E Folder" → submit → assert folder "E2E Folder" xuất hiện trong sidebar; (3) upload file PNG nhỏ → assert progress bar → assert file xuất hiện trong grid sau upload; (4) click 3-dot của file → "Đổi tên" → nhập tên mới → Enter → assert tên mới trong grid; (5) click 3-dot → "Xóa" → confirm → assert file biến mất khỏi grid

**Checkpoint**: `npm run dev -w frontend` → `/media` → FolderTree sidebar hiển thị → Upload PNG → grid shows thumbnail → Rename works → Move to folder works → Delete file → EmptyState khi hết file.

---

## Phase 12: Email Configuration (FR-UI-034–036)

**Purpose**: Tab "Email" trong Settings — form cấu hình SMTP gửi email hệ thống với Test Connection.

**Depends on**: Phase 2 (T151 settings.api.ts) + Phase 6 (T165 SettingsSubNav, T169 SettingsSystemPage pattern) + backend settings module từ spec 001.

**Independent Test**: Login admin → `/settings/email` → tab "Email" active trong sub-nav → điền smtp.mailgun.org:587 TLS + credentials → "Test Connection" → toast "Kết nối thành công (Xms)" → "Save Changes" → toast → reload → thông tin vẫn còn.

- [x] T199 [P] Update `frontend/src/entities/settings/settings.types.ts`: thêm `ConnectionMethod = 'smtp' | 'sendgrid_api' | 'mailgun_api' | 'aws_ses'`, `SmtpSecurity = 'tls' | 'ssl' | 'none'`, `EmailConfig { connectionMethod: ConnectionMethod; smtpHost: string; smtpPort: number; smtpSecurity: SmtpSecurity; smtpUsername: string; smtpPassword: string; fromAddress: string }`, `EmailTestResult { connected: boolean; latencyMs?: number; error?: string }`; update `frontend/src/entities/settings/settings.api.ts`: thêm `useTestEmailConnection()` mutation → `POST /api/v1/settings/email/test` body `Omit<EmailConfig, 'connectionMethod' | 'fromAddress'>` → `EmailTestResult` (dùng `apiClient.post`; cache key không cần — đây là action mutation, không phải query)
- [x] T200 Create `frontend/src/features/settings/EmailConfigForm.tsx` (RHF + `emailConfigSchema` từ data-model.md; pre-load bằng `useSettings()` filter `group: 'email'` → map keys sang form default values; layout theo screenshot: Connection Method `<Select>` (smtp→"SMTP", sendgrid_api→"SendGrid API", mailgun_api→"Mailgun API", aws_ses→"AWS SES"); `<Separator>`; SMTP Server `<Input placeholder="smtp.mailgun.org">` + helper "The hostname or IP address of your SMTP server"; Port `<Input type="number" defaultValue={587}>` + Security `<Select>` (tls→"TLS (Recommended)", ssl→"SSL", none→"None") cùng hàng 2 cột; `<Separator>`; Username `<Input>` + Password `<Input type="password">` với `<Button variant="ghost" size="icon">` toggle `<Eye>`/`<EyeOff>` cùng hàng 2 cột; `<Separator>`; 'From' Email Address `<Input type="email" placeholder="notifications@example.com">` + helper "Default address used when sending system emails"; footer: `<Button variant="outline" onClick={handleTest} disabled={isTesting}><RefreshCw className="mr-2 h-4 w-4">Test Connection</Button>` + `<Button type="submit" disabled={isSaving}>Save Changes</Button>`; handleTest: `useTestEmailConnection().mutate(values)` → success → `toast({ title: 'Kết nối thành công', description: 'Latency: Xms' })` / error → `toast({ variant: 'destructive', description: data.error })`; onSubmit: lần lượt `useUpdateSetting().mutate({ key, value })` cho mỗi key của emailConfigSchema → success toast "Lưu cấu hình email thành công")
- [x] T201 Update `frontend/src/features/settings/SettingsSubNav.tsx`: thêm item `{ key: 'email', label: 'Email', icon: <Mail size={16}> }` vào system settings sub-nav list (chèn sau Security, trước Maintenance); create `frontend/src/pages/SettingsEmailPage.tsx` (breadcrumb: Dashboard / Cài đặt / Email; layout 2 cột giống SettingsSystemPage: `<SettingsSubNav activeItem="email">` (240px) + `<EmailConfigForm>`; pre-passes group-filtered settings từ `useSettings()`); update `frontend/src/app/router.tsx`: thêm `<Route path="/settings/email" element={<ProtectedRoute requirePermission="settings.manage"><SettingsEmailPage /></ProtectedRoute>} />`; update route config breadcrumb array: thêm `{ path: '/settings/email', label: 'Email', parent: '/settings' }`
- [x] T202 Backend — Email test endpoint: trong `backend/src/modules/settings/settings.service.ts` thêm `testSmtpConnection(cfg: { host: string; port: number; security: 'tls'|'ssl'|'none'; username: string; password: string }): Promise<{ connected: boolean; latencyMs: number }>` dùng `nodemailer.createTransport({ host, port, secure: cfg.security==='ssl', auth: { user: cfg.username, pass: cfg.password }, tls: { rejectUnauthorized: false } })` → `transport.verify()` + measure time → return result; trong `backend/src/modules/settings/settings.controller.ts` thêm `testEmailConnection(req, res, next)` (Zod validate body → gọi service → `res.json(success(result))`); trong `backend/src/modules/settings/settings.routes.ts` thêm `settingsRouter.post('/email/test', authMiddleware, requirePermission('settings.manage'), testEmailConnection)`; run `npm install nodemailer @types/nodemailer -w backend` nếu chưa có; seed email setting keys vào DB (group `email`, isPublic false): `email.connection_method` (string, default 'smtp'), `email.smtp.host` (string), `email.smtp.port` (number, default 587), `email.smtp.security` (string, default 'tls'), `email.smtp.username` (string), `email.smtp.password` (string), `email.from_address` (string)

**Checkpoint**: `curl -X POST http://localhost:3000/api/v1/settings/email/test -H "Authorization: Bearer <token>" -d '{"host":"smtp.mailgun.org","port":587,"security":"tls","username":"test","password":"test"}'` → response `{ connected: false, error: "..." }` (SMTP reject — expected); frontend `/settings/email` → form loads → Test Connection → toast → Save Changes → toast → reload → form values persist.

---

## Phase 13: Localization Settings + System Settings Layout Redesign (FR-UI-015 fix, FR-UI-037)

**Purpose**: Điều chỉnh layout System Settings về đúng design (2 cột: vertical card nav + content panel) và thêm màn hình Localization Settings đầy đủ theo ảnh mockup.

**Depends on**: Phase 6 (T165–T169 settings foundation) + Phase 12 (T199–T202) đã hoàn thành.

**Independent Test**: Login admin → `/settings/system` → trang hiển thị 2 cột: left có card nav General/Localization/Security/Maintenance → click "Localization" → panel phải hiển thị Localization Settings → chọn ngôn ngữ "Vietnamese" → chọn múi giờ "Asia/Ho_Chi_Minh" → chọn "DD/MM/YYYY" → chọn "VND" → toggle Enable Vietnamese ON → "Save Localization" → toast thành công → reload → giá trị vẫn giữ nguyên.

- [x] T203 [P] Create `frontend/src/features/settings/SystemSettingsNav.tsx` (vertical card nav INSIDE SettingsSystemPage; props: `activeItem: 'general'|'localization'|'security'|'maintenance'`, `onSelect: (item) => void`; render: `<div className="rounded-lg border bg-card p-2 space-y-1">` (w-60); 4 nav items each as `<button>` with `clsx` — active state: `bg-primary/10 text-primary font-medium`, default: `text-muted-foreground hover:bg-muted hover:text-foreground`; each item: icon (16px) + label in a `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm w-full text-left`; icon map: general→`<Settings2>`, localization→`<Globe>`, security→`<ShieldCheck>`, maintenance→`<Wrench>`; label map: general→"General", localization→"Localization", security→"Security", maintenance→"Maintenance")
- [x] T204 Create `frontend/src/features/settings/LocalizationForm.tsx` (pre-load via `useSettings('localization')` → map keys; RHF + Zod `localizationSchema`; layout: header "Localization Settings (Cài đặt bản địa hóa)" + subtitle; hàng 1: Default Language `<select>` (options: `en`→"English (Tiếng Anh)", `vi`→"Vietnamese (Tiếng Việt)", `fr`→"French (Tiếng Pháp)") + Timezone `<Input>` placeholder "(UTC+07:00) Bangkok, Hanoi, Jakarta" — key `localization.timezone`; hàng 2: Date Format `<select>` (DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD) + Currency `<select>` (USD→"USD - US Dollar", VND→"VND - Vietnamese Dong", EUR→"EUR - Euro"); section "Multi-language Support (Hỗ trợ đa ngôn ngữ)" — Enable Vietnamese `<input type="checkbox" role="switch">` key `localization.lang_vi` với auto-save 500ms debounce; Enable French `<input type="checkbox" role="switch">` key `localization.lang_fr` auto-save; footer: `<Button variant="outline" onClick={handleDiscard}>Discard Changes</Button>` + `<Button type="submit" loading={isSubmitting}>Save Localization</Button>`; handleDiscard: `reset(defaultValues)`; onSubmit: `useUpdateSetting().mutateAsync()` for each of 4 keys → toast "Lưu cài đặt ngôn ngữ thành công")
- [x] T205 Update `frontend/src/pages/SettingsSystemPage.tsx` (change to 2-column layout: `<div className="flex gap-6 items-start">`; left: `<SystemSettingsNav activeItem={activeItem} onSelect={setActiveItem}>` (w-60 shrink-0); right: `<div className="flex-1">` with conditional render: `activeItem === 'general'` → `<SystemSettingsForm>`; `activeItem === 'localization'` → `<LocalizationForm>`; `activeItem === 'security'` → `<div className="rounded-lg border bg-card p-6"><p className="text-muted-foreground">Security settings — coming soon.</p></div>`; `activeItem === 'maintenance'` → `<div className="rounded-lg border bg-card p-6"><p className="text-muted-foreground">Maintenance settings — coming soon.</p></div>`; `useState<'general'|'localization'|'security'|'maintenance'>('general')` for `activeItem`; keep `<PageHeader title="System Settings" description="Manage global configuration for the application environment.">`above layout)
- [x] T206 Backend seed — localization settings: trong `backend/prisma/seeds/05_settings.ts` thêm 6 keys vào array `settings`: `{ key: 'localization.default_language', value: 'en', type: 'string', group: 'localization', isPublic: true }`, `{ key: 'localization.timezone', value: 'Asia/Ho_Chi_Minh', type: 'string', group: 'localization', isPublic: true }`, `{ key: 'localization.date_format', value: 'DD/MM/YYYY', type: 'string', group: 'localization', isPublic: true }`, `{ key: 'localization.currency', value: 'USD', type: 'string', group: 'localization', isPublic: true }`, `{ key: 'localization.lang_vi', value: true, type: 'boolean', group: 'localization', isPublic: false }`, `{ key: 'localization.lang_fr', value: false, type: 'boolean', group: 'localization', isPublic: false }`

**Checkpoint**: `/settings/system` → 2-col layout renders → click "Localization" in left nav → right panel shows language/timezone/dateformat/currency selects → change language to "Vietnamese" → Save Localization → toast → reload page → language still "Vietnamese". Toggle "Enable Vietnamese" → auto-saves → reload → still ON.

---

---

## Phase 14: Hierarchical Folder Support (FR-UI-038–041)

**Purpose**: Nâng cấp hệ thống thư mục từ flat list thành cây phân cấp nhiều cấp với giới hạn độ sâu cấu hình qua env (`FOLDER_MAX_DEPTH`, default 10).

**Depends on**: Phase 10 (T175–T180 folder module backend) + Phase 11 (T181–T198 media library frontend) đã hoàn thành.

**Independent Test**: Login admin → `/media` → sidebar hiển thị folder "jhk" → click ▶ để expand → thấy sub-folder "a", "b", "c" → click "a" để expand → thấy sub-folder con của "a" → chuột phải "Tạo thư mục con" → đặt tên → folder mới xuất hiện lồng trong "a" → breadcrumb hiển thị "Tất cả / jhk / a / sub-a". Tạo 10 cấp → thử tạo cấp 11 → backend trả 400 + toast lỗi.

- [x] T207 Backend — env + config: trong `backend/src/config/env.config.ts` thêm `FOLDER_MAX_DEPTH: z.string().default('10').transform(Number)` vào `envSchema`; trong object `config.storage` thêm `folderMaxDepth: parsed.data.FOLDER_MAX_DEPTH`; cập nhật `backend/.env.example` thêm dòng `FOLDER_MAX_DEPTH=10` với comment `# Maximum folder nesting depth (default 10)`
- [x] T208 [P] Backend — folder repository: trong `backend/src/modules/storage/folder/folder.types.ts` cập nhật `FolderNode` thêm `hasChildren: boolean` và `depth: number`; trong `backend/src/modules/storage/folder/folder.repository.ts`: (1) cập nhật `mapFolder` để include `_count.children` → `hasChildren`; (2) thêm hàm `getFolderDepth(id: string): Promise<number>` — đi ngược lên qua `parentId` cho đến khi `parentId === null`, đếm số bước (depth root = 0, mỗi cấp +1); (3) thêm hàm `getAncestors(id: string): Promise<{id: string; name: string}[]>` — walk ngược lên qua parentId, push mỗi node, reverse để trả từ root → target; (4) update `findFolders` include `_count: { select: { files: ..., children: { where: { deletedAt: null } } } }`
- [x] T209 Backend — folder service + cascade delete: trong `backend/src/modules/storage/folder/folder.service.ts`: (1) `createFolder(dto)` — trước khi tạo: nếu `dto.parentId` tồn tại, gọi `folderRepo.getFolderDepth(dto.parentId)`, nếu `depth + 1 >= config.storage.folderMaxDepth` throw `BadRequestException(\`Đã đạt giới hạn ${config.storage.folderMaxDepth} cấp thư mục\`)`; (2) thay `deleteFolder` — gọi hàm mới `folderRepo.cascadeDeleteFolder(id)` thay vì `softDeleteFolder`; trong `folder.repository.ts` thêm `cascadeDeleteFolder(id)`: BFS/DFS collect tất cả descendant ids → `prisma.file.updateMany({ where: { folderId: { in: allIds }, deletedAt: null }, data: { folderId: null } })` → `prisma.folder.updateMany({ where: { id: { in: allIds }, deletedAt: null }, data: { deletedAt: new Date() } })` (bao gồm cả node gốc)
- [x] T210 [P] Backend — ancestors endpoint: trong `backend/src/modules/storage/folder/folder.controller.ts` thêm `getFolderAncestors(req, res, next)` — lấy `req.params.id` → gọi `folderService.getAncestors(id)` → `res.json(success(ancestors))`; trong `folder.service.ts` thêm `getAncestors(id)` gọi repo; trong `backend/src/modules/storage/folder/folder.routes.ts` thêm `folderRouter.get('/:id/ancestors', authMiddleware, requirePermission('storage.list'), getFolderAncestors)` — PHẢI đặt TRƯỚC route `/:id` PATCH nếu có
- [x] T211 [P] Frontend — folder types + api hook: trong `frontend/src/entities/folder/folder.types.ts` thêm `hasChildren: boolean` và `depth: number` vào interface `Folder`; trong `frontend/src/entities/folder/folder.api.ts` thêm `useFolderAncestors(id: string | null)` — khi `id === null` return `{ data: [] }`; khi có id: `GET /api/v1/folders/:id/ancestors` → `{id: string; name: string}[]`; cache key `['folders', id, 'ancestors']` staleTime 60s
- [x] T212 Frontend — FolderTree recursive rewrite: viết lại `frontend/src/features/media-library/FolderTree.tsx` hoàn toàn: tạo `RecursiveFolderItem` component nhận props `folder: Folder`, `depth: number`, `maxDepth: number`, `selectedFolderId: string | null`, `onSelect: (id: string | null) => void`; state: `isExpanded: boolean` (default false); khi `isExpanded === true` → gọi `useFolders(folder.id)` để load children (enabled chỉ khi isExpanded); render: indent `paddingLeft: depth * 16px`; nếu `folder.hasChildren`: hiện `<ChevronRight>` (khi collapsed) hoặc `<ChevronDown>` (khi expanded) — click toggle `isExpanded`; nếu không có children: spacer 16px; folder icon `<Folder>` / `<FolderOpen>`; tên folder; context menu 3-dot: "Tạo thư mục con" (disabled + tooltip khi `depth + 1 >= maxDepth`) / "Đổi tên" / "Xóa"; khi expanded + children loaded → render `RecursiveFolderItem` cho mỗi child với `depth + 1`; `FolderTree` root: fetch `useFolders(null)` → render root items với `depth=0`; truyền `maxDepth` từ env (dùng constant `FOLDER_MAX_DEPTH = 10` hoặc từ public settings)
- [x] T213 [P] Frontend — FolderCreateModal update: cập nhật `frontend/src/features/media-library/FolderCreateModal.tsx`: thêm prop `parentFolderName?: string`; nếu có `parentFolderName`: hiện subtitle "Tạo thư mục con trong **{parentFolderName}**" bên dưới tiêu đề dialog; không thay đổi logic submit (vẫn truyền `parentId`)
- [x] T214 Frontend — MediaLibraryPage breadcrumb: trong `frontend/src/pages/MediaLibraryPage.tsx` sử dụng `useFolderAncestors(activeFolderId)` → khi `activeFolderId === null` chỉ hiển thị "Tất cả file"; khi có id: render breadcrumb `Tất cả file / {ancestor1.name} / {ancestor2.name} / ... / {currentFolder.name}` — mỗi segment là `<button onClick={() => { setActiveFolderId(segment.id); }}>`; styling: `text-sm text-muted-foreground` với separator `/`; curent folder in `font-medium text-foreground`

**Checkpoint**: `/media` → tạo folder A → mở context menu A → "Tạo thư mục con" → tạo B trong A → expand A → thấy B → expand B → tạo C trong B → breadcrumb hiển thị "Tất cả file / A / B / C" → delete A → tất cả descendants bị xóa + file moved to root.

---

## Phase 15: Storage Configuration UI (FR-UI-042–045)

**Purpose**: Cho phép admin chọn và cấu hình storage provider (Local/MinIO/S3/GCS) từ Settings UI, không cần chỉnh env và restart backend. Backend caches adapter 60s, tự reload sau khi settings thay đổi.

**Depends on**: Phase 6 (settings pattern) + Phase 10 (storage module) đã hoàn thành.

**Independent Test**: Login admin → `/settings/storage` → chọn MinIO → nhập endpoint/bucket/credentials → Test Connection → toast kết quả → Save Changes → upload file → file dùng MinIO → đổi về Local → upload file mới → file dùng local.

- [x] T215 Backend — S3 adapter config struct: cập nhật `backend/src/modules/storage/adapters/s3.adapter.ts` — thêm interface `S3AdapterConfig { region, bucket, endpoint?, accessKey?, secretKey? }`; thay constructor `(region, bucket)` bằng `(config: S3AdapterConfig)`; đọc `config.endpoint ?? process.env['STORAGE_ENDPOINT']` và `config.accessKey ?? process.env['STORAGE_ACCESS_KEY']`
- [x] T216 Backend — storage factory với cache: tạo `backend/src/modules/storage/storage.factory.ts` — export `getStorageAdapter(): Promise<FileStorage>` với in-memory cache TTL 60s; đọc `storage.provider` từ DB settings (qua Redis cache) rồi fallback env var; hỗ trợ providers `local | minio | s3 | gcs`; export `invalidateStorageAdapterCache()` để gọi khi settings thay đổi
- [x] T217 Backend — storage.service dùng factory: cập nhật `backend/src/modules/storage/storage.service.ts` — thay `getAdapter()` sync bằng `await getStorageAdapter()` từ factory; xóa adapter creation code cũ
- [x] T218 Backend — seed storage settings: trong `backend/prisma/seeds/05_settings.ts` thêm 6 keys group `storage`: `storage.provider` (default `local`), `storage.region` (default `us-east-1`), `storage.endpoint`, `storage.bucket`, `storage.access_key`, `storage.secret_key`
- [x] T219 Backend — test storage endpoint + service: trong `backend/src/modules/settings/settings.schema.ts` thêm `testStorageConnectionSchema`; trong `settings.service.ts` thêm `testStorageConnection(cfg)` — local trả `{connected: true}`; s3/minio tạo S3Client trực tiếp và gọi `ListObjectsV2Command` để verify; thêm import `S3Client, ListObjectsV2Command` từ `@aws-sdk/client-s3`; trong `settings.controller.ts` thêm handler `testStorageConnection`; trong `settings.routes.ts` thêm `POST /storage/test`
- [x] T220 [P] Backend — cache invalidation khi update storage setting: trong `settings.service.ts` → `updateSetting()`, sau khi `settingsRepo.upsert()` nếu `key.startsWith('storage.')` thì gọi `invalidateStorageAdapterCache()`
- [x] T221 [P] Frontend — types + api hook: trong `frontend/src/entities/settings/settings.types.ts` thêm `StorageProvider`, `StorageConfig`, `StorageTestResult`; trong `settings.api.ts` thêm `useTestStorageConnection()` mutation gọi `POST /api/v1/settings/storage/test`
- [x] T222 Frontend — StorageConfigForm: tạo `frontend/src/features/settings/StorageConfigForm.tsx` — load `useSettings('storage')`; provider selector radio cards (4 options, GCS disabled); conditional fields (endpoint chỉ MinIO; bucket/region/access_key/secret_key cho s3/minio/gcs); secret key có toggle show/hide; nút "Test Connection" (chỉ khi provider ≠ local, loading state); nút "Lưu thay đổi" (PATCH từng key qua `useUpdateSetting`)
- [x] T223 [P] Frontend — SettingsStoragePage + route: tạo `frontend/src/pages/SettingsStoragePage.tsx`; trong `frontend/src/app/router.tsx` thêm lazy import + route `/settings/storage`; trong `SettingsSubNav.tsx` thêm tab `{ path: '/settings/storage', label: 'Lưu trữ' }`

**Checkpoint**: `/settings/storage` → tab "Lưu trữ" active → radio card "MinIO" → nhập endpoint `http://minio:9000`, bucket `media`, access key, secret → click "Test Connection" → toast success/error → click "Lưu thay đổi" → toast "Đã lưu" → upload file mới tại `/media` → file dùng MinIO adapter.

---

## Phase 16: Notification Bell + SSE Real-time (FR-UI-046–051)

**Purpose**: Thêm icon chuông thông báo vào header với badge số lượng chưa đọc, dropdown danh sách, và real-time push qua SSE (Server-Sent Events) — không polling, không WebSocket dependency mới.

**Transport decision**: SSE qua `fetch` với Authorization header — phù hợp dự án vì: không cần thư viện mới (browser native), Express hỗ trợ native, Redis Pub/Sub sẵn có cho multi-instance, EventSource auto-reconnect. WebSocket overkill cho one-way notification push.

**Depends on**: Phase 2 (T151 settings entity), Phase 3 (auth/JWT), notification module backend.

**Independent Test**: Login → header hiện chuông → assign role cho user → chuông bounce + badge "1" → click chuông → dropdown mở → thấy "Role assigned" → click item → item chuyển sang đã đọc → badge biến mất.

- [x] T224 Backend — unread-count route: trong `notification.controller.ts` thêm `getUnreadCount(req, res, next)` → `notifService.getUnreadCount(userId)` → `res.json(success({ count }))`; trong `notification.routes.ts` thêm `GET /unread-count` TRƯỚC route `/` để tránh conflict
- [x] T225 Backend — SSE manager: tạo `backend/src/modules/notification/sse-manager.ts` — class `SseManager` với `Map<userId, Set<Response>>`; export singleton `sseManager`; methods: `connect(userId, res)`, `disconnect(userId, res)`, `push(userId, data)` (ghi `data: ${JSON.stringify(data)}\n\n` đến tất cả connections của user)
- [x] T226 Backend — SSE stream endpoint: trong `notification.controller.ts` thêm `streamNotifications(req, res)` — set headers SSE (`Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`); `sseManager.connect(userId, res)`; heartbeat `setInterval` 25s ghi `: ping\n\n`; cleanup `req.on('close')` → `clearInterval + sseManager.disconnect`; trong `notification.routes.ts` thêm `GET /stream`
- [x] T227 Backend — SSE push khi dispatch inapp: trong `notification.service.ts` → `dispatch()`: sau `notifRepo.create()` với channel `inapp`, gọi `sseManager.push(dto.userId, { id, type, title, body, createdAt })` ngay lập tức
- [x] T228 [P] Backend — cleanup InAppChannelHandler: xóa log warning "not implemented" khỏi `inapp.channel.ts`, thay bằng no-op vì SSE push đã xử lý trong service
- [x] T229 [P] Frontend — notification entity: tạo `frontend/src/entities/notification/notification.types.ts` (`Notification`, `NotificationListResult`, `UnreadCount`, `SseNotificationPayload`); tạo `notification.api.ts` với hooks: `useNotifications(size)`, `useUnreadCount()` (refetchInterval 60s), `useMarkAsRead()`, `useMarkAllAsRead()`
- [x] T230 [P] Frontend — SSE stream hook: tạo `frontend/src/entities/notification/useNotificationStream.ts` — hook dùng `fetch` + `ReadableStream` (không dùng `EventSource` vì cần set Authorization header); khi nhận `data:` line → invalidate `['notifications']` query + gọi `onNew()` callback; auto-reconnect sau 3 giây; cleanup khi unmount
- [x] T231 Frontend — NotificationBell component: tạo `frontend/src/features/notification/NotificationBell.tsx` — `<Bell>` icon trong DropdownMenu.Trigger; badge đỏ số chưa đọc (max "99+"); `animate-bounce` 4 giây khi `onNew` từ stream; dropdown panel 320px: header + danh sách 20 item (highlight unread, chấm primary); click item → markAsRead; "Đánh dấu tất cả đã đọc"; `timeAgo` formatter tiếng Việt
- [x] T232 Frontend — Header update: trong `frontend/src/widgets/AppShell/Header.tsx` thêm `import { NotificationBell }` + render `<NotificationBell />` giữa `<ThemeToggle />` và `<DropdownMenu.Root>` avatar

**Checkpoint**: Open app → chuông hiện trong header → mở DevTools Network → thấy `/api/v1/notifications/stream` kết nối type `fetch` duy trì lâu dài → trigger notification (assign role) → badge cập nhật ngay + chuông bounce → click đọc → unread count giảm.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Foundation)**: No dependencies — start immediately
- **Phase 2 (Entities)**: Depends on Phase 1 (TypeScript types need CSS + compile setup)
- **Phase 3 (US1 Auth)**: Depends on Phase 1 + 2
- **Phase 4 (US2 Users)**: Depends on Phase 1 + 2
- **Phase 5 (US3 Roles)**: Depends on Phase 1 + 2
- **Phase 6 (US4 Settings)**: Depends on Phase 1 + 2
- **Phase 7 (US5 Theme)**: Depends on Phase 1 (T139–T141 already done there)
- **Phase 8 (Dashboard + Router)**: Depends on ALL phases 1–7
- **Phase 9 (Tests)**: Depends on Phase 8
- **Phase 10 (Backend Media Patch)**: Can run in PARALLEL with phases 1–9 (different codebase layer — backend)
- **Phase 11 (Media Library Frontend)**: Depends on Phase 10 (T175–T180) + Phase 1 + Phase 2
- **Phase 12 (Email Configuration)**: Depends on Phase 2 (T151 settings.api.ts) + Phase 6 (T165 SettingsSubNav pattern); T202 (backend) can run in parallel with Phase 12 frontend tasks — different codebase layer

### Parallel Opportunities Within Phase 1

T140, T141, T142, T143, T144, T145 can all run in parallel (different files).
T146 depends on T142 (uses StatusBadge). T147 depends on T146. T148 depends on T141 + T147.

### Parallel Opportunities After Phase 2

Once T149 + T150 + T151 are done:
- Phase 3 (US1 Auth) and Phase 4 (US2 Users) can run in parallel
- Phase 5 (US3 Roles) can start once T150 is done
- Phase 6 (US4 Settings) can start once T151 is done

### Parallel Opportunities in Phase 10

T176, T177, T178, T179 can run in parallel (different files). T175 (migration) must run first. T180 (register router + seed) depends on T175 + T178.

### Parallel Opportunities in Phase 11

T181, T182, T183, T184, T185 can run in parallel (different files).
T186, T188, T189, T190, T191, T192 can run in parallel after T181 + T182 done.
T187 depends on T186. T193 depends on T184 + T186 + T187 + T188 + T189 + T190 + T191 + T192.
T194, T195, T196 depend on T193. T197, T198 depend on T195.

---

## Implementation Strategy

### MVP First (US1 + US2 only)

1. Phase 1: Foundation → Phase 2: Entities → Phase 3: Auth → Phase 4: Users
2. **STOP and VALIDATE**: Login works, user CRUD works, Admin Shell renders
3. Ship as v0.1 — admin can manage users

### Full Delivery

Add Phase 5 (Roles) → Phase 6 (Settings) → Phase 7 (Theme persistence) → Phase 8 (Dashboard) → Phase 9 (Tests) → Phase 10 (Backend patch, can overlap) → Phase 11 (Media Library)

---

## Notes

- T139–T174 = 36 tasks (original frontend)
- T175–T180 = 6 tasks (backend media patch)
- T181–T198 = 18 tasks (frontend media library)
- T199–T202 = 4 tasks (email configuration — Phase 12)
- T203–T206 = 4 tasks (localization + layout fix — Phase 13)
- T207–T214 = 8 tasks (hierarchical folders — Phase 14)
- T215–T223 = 9 tasks (storage configuration UI — Phase 15)
- T224–T232 = 9 tasks (notification bell + SSE — Phase 16)
- **Total: 94 tasks**
- US1 (P1): T152–T155 — 4 tasks
- US2 (P1): T156–T160 — 5 tasks
- US3 (P2): T161–T164 — 4 tasks
- US4 (P2): T165–T169, T199–T202 — 9 tasks (includes email config)
- US5 (P3): T140, T141, T170 — 3 tasks (spread across phases 1 + 7)
- US6 (P2): T175–T198 — 24 tasks (6 backend + 18 frontend)
- Foundation/shared: T139, T142–T148 — 8 tasks
- Entity hooks: T149–T151 — 3 tasks
- Dashboard + Router: T171–T172 — 2 tasks
- Tests: T173–T174 + T197–T198 — 4 tasks
