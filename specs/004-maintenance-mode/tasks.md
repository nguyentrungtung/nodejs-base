# Tasks: Maintenance Mode

**Input**: Design documents from `specs/004-maintenance-mode/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | data-model.md ✅ | quickstart.md ✅

**Note**: Tính năng này phần lớn đã được implement từ trước. Tasks này đánh dấu phần đã xong [X] và chỉ liệt kê những phần còn thiếu cần làm.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (files khác nhau, không phụ thuộc nhau)
- **[Story]**: User story tương ứng (US1, US2, US3)
- Đường dẫn file đầy đủ trong description

---

## Phase 1: Setup (Không cần — đã có sẵn)

**Purpose**: Kiểm tra prerequisites

- [X] T001 Verify `maintenance.bypass` permission seeded in `backend/prisma/seeds/01_permissions.ts`
- [X] T002 Verify `system.maintenance_mode` + `system.maintenance_message` seeded in `backend/prisma/seeds/05_settings.ts`

---

## Phase 2: Foundational (Backend — DONE)

**Purpose**: Backend middleware 3-layer protection

**⚠️ COMPLETED**: Toàn bộ backend đã được implement và integrate

- [X] T003 [P] Implement `maintenanceMiddleware` in `backend/src/common/middleware/maintenance.middleware.ts`
  - Reads `system.maintenance_mode` from settingsRepo
  - Whitelist: /auth, /settings/public, /health, /api/docs, /uploads, /i18n
  - Checks `maintenance.bypass` from JWT token
  - Returns HTTP 503 `MAINTENANCE_MODE` when blocked
- [X] T004 [P] Register `maintenanceMiddleware` in `backend/src/app.ts` (before all business routes, after cookie parser)

**Checkpoint**: Backend fully blocks requests ✅

---

## Phase 3: User Story 1 — Super Admin bật/tắt bảo trì (Priority: P1) 🎯 MVP

**Goal**: Super Admin có thể bật/tắt chế độ bảo trì từ Settings UI, thay đổi có hiệu lực ngay lập tức.

**Independent Test**: Bật maintenance → gọi `GET /api/v1/users` bằng Regular User → nhận 503. Tắt maintenance → gọi lại → 200.

### Implementation for User Story 1

- [X] T005 [P] [US1] Settings PATCH endpoint hoạt động: `PATCH /api/v1/settings/system.maintenance_mode` in `backend/src/modules/settings/settings.routes.ts` (đã có sẵn)
- [X] T006 [P] [US1] Frontend `useUpdateSetting()` hook exists in `frontend/src/entities/settings/settings.api.ts`
- [X] T007 [P] [US1] Maintenance toggle in `SystemSettingsForm.tsx` in `frontend/src/features/settings/SystemSettingsForm.tsx` (trong General tab)
- [X] T008 [US1] Create dedicated `MaintenanceForm.tsx` in `frontend/src/features/settings/MaintenanceForm.tsx`
  - Dùng `useSettings()` + `useUpdateSetting()` (same pattern as SystemSettingsForm)
  - Toggle switch cho `system.maintenance_mode`
  - Warning alert khi toggle ON: "Cảnh báo: Bật chế độ bảo trì sẽ chặn toàn bộ người dùng"
  - Textarea cho `system.maintenance_message` (hiển thị khi toggle ON)
  - Save + Discard buttons
- [X] T009 [US1] Update `SettingsSystemPage.tsx` in `frontend/src/pages/SettingsSystemPage.tsx`
  - Import `MaintenanceForm` from `@features/settings/MaintenanceForm`
  - Thay `<ComingSoonPanel>` ở `activeItem === 'maintenance'` bằng `<MaintenanceForm />`

**Checkpoint**: Super Admin có UI riêng cho Maintenance tab, bật/tắt hoạt động ✅

---

## Phase 4: User Story 2 — Regular User bị chặn và xem trang bảo trì (Priority: P2)

**Goal**: Regular User bị tự động redirect về `/maintenance` và mọi API call bị từ chối 503 khi bảo trì bật.

**Independent Test**: Bật bảo trì → đăng nhập Regular User → xác nhận redirect về `/maintenance` → tắt bảo trì → tải lại → vào được hệ thống.

### Implementation for User Story 2

**FULLY COMPLETED** — Tất cả đã implement:

- [X] T010 [P] [US2] `MaintenanceGuard` component in `frontend/src/app/router.tsx`
  - Đọc `system.maintenance_mode` từ `usePublicSettings()`
  - Kiểm tra `permissions.includes('maintenance.bypass')`
  - Redirect về `/maintenance` nếu bảo trì bật và không có bypass
- [X] T011 [P] [US2] 503 Axios interceptor in `frontend/src/shared/api/client.ts`
  - Bắt response với `status === 503 && data.errorCode === 'MAINTENANCE_MODE'`
  - Redirect `window.location.href = '/maintenance'`
- [X] T012 [US2] `/maintenance` route registered in `frontend/src/app/router.tsx` (public route, no auth required)

**Checkpoint**: Regular User bị chặn hoàn toàn — cả Frontend guard lẫn Backend middleware ✅

---

## Phase 5: User Story 3 — Trang bảo trì hiển thị thông báo rõ ràng (Priority: P3)

**Goal**: Trang `/maintenance` hiển thị thông báo thân thiện, hỗ trợ thông điệp tùy chỉnh từ Admin, không có menu điều hướng thông thường.

**Independent Test**: Bật bảo trì → truy cập `/maintenance` → xác nhận hiển thị message, không có sidebar/menu.

### Implementation for User Story 3

**FULLY COMPLETED** — Tất cả đã implement:

- [X] T013 [P] [US3] `MaintenancePage.tsx` in `frontend/src/pages/MaintenancePage.tsx`
  - Hiển thị thông báo bảo trì (standalone, không có Header/Sidebar)
  - Đọc `system.maintenance_message` từ `usePublicSettings()`
  - Fallback: "Hệ thống đang được bảo trì. Vui lòng quay lại sau."
  - Nút "Thử lại" (reload) + nút "Quản trị viên" (→ /login)
  - Hiển thị nút "Đăng nhập" khi hệ thống không còn bảo trì
- [X] T014 [US3] Trang hoạt động đúng khi truy cập `/maintenance` khi hệ thống không bảo trì (không redirect về root — người dùng thấy giao diện thông báo bình thường)

**Checkpoint**: Trang bảo trì hiển thị đúng, thân thiện ✅

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Hoàn thiện, docs, và verification

- [X] T015 Run smoke tests từ `quickstart.md` — verify all 5 test cases pass
- [X] T016 [P] Update `docs/work-log/2026-06.md` — ghi entry cho maintenance mode feature
- [X] T017 [P] Run `npm run typecheck` trong `frontend/` và `backend/` — 0 new TS errors (maintenance.middleware.ts type fixed)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1–2** (Setup + Foundational): DONE — no action needed
- **Phase 3** (US1): Phụ thuộc Phase 1+2 — **PENDING** (2 tasks còn lại: T008, T009)
- **Phase 4** (US2): DONE — phụ thuộc Phase 2
- **Phase 5** (US3): DONE — phụ thuộc Phase 2
- **Phase 6** (Polish): Phụ thuộc T008 + T009 hoàn tất

### User Story Dependencies

- **US1 (P1)**: T008 → T009 (sequential — T009 imports MaintenanceForm từ T008)
- **US2 (P2)**: DONE — independent
- **US3 (P3)**: DONE — independent

### Tasks còn lại (PHẢI làm)

```
T008 → T009 → T015, T016, T017 (T015-T017 có thể parallel)
```

---

## Parallel Example: User Story 1

```bash
# Chỉ có T008 và T009, sequential:
Task T008: "Create MaintenanceForm.tsx" (foundation cho T009)
Task T009: "Update SettingsSystemPage.tsx" (phụ thuộc T008 hoàn tất)

# Polish tasks có thể parallel sau khi T009 xong:
Task T015: "Run smoke tests"
Task T016: "Update work-log"
Task T017: "Run typecheck"
```

---

## Implementation Strategy

### MVP (Minimal Work Remaining)

Chỉ 2 file cần implement:
1. `T008` — Tạo `MaintenanceForm.tsx`
2. `T009` — Update `SettingsSystemPage.tsx`

Sau đó verify với smoke tests từ quickstart.md.

### Incremental Delivery

Toàn bộ tính năng đã hoạt động ở Backend + Frontend guard + Axios interceptor + Maintenance page. Việc còn lại chỉ là UI settings panel riêng cho tab Bảo trì. Feature có thể ship ngay sau T008+T009.

---

## Notes

- [P] tasks = files khác nhau, không phụ thuộc nhau
- [X] tasks = đã implement và verified
- [ ] tasks = còn lại cần làm (chỉ T008, T009, T015-T017)
- T008 trước T009 vì T009 import component từ T008
- Smoke tests (T015) chạy sau khi T009 xong
