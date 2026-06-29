# Implementation Plan: Maintenance Mode

**Branch**: `004-maintenance-mode` | **Date**: 2026-06-24 | **Spec**: [spec.md](./spec.md)

---

## Summary

Tính năng **Chế độ bảo trì hệ thống** cho phép Super Admin bật/tắt một cờ cấu hình trong DB, khiến Backend từ chối toàn bộ request từ người dùng thông thường (HTTP 503 `MAINTENANCE_MODE`), trong khi Frontend tự động redirect họ về trang `/maintenance`. Tài khoản có quyền `maintenance.bypass` không bị ảnh hưởng.

**Phát hiện quan trọng**: Khi phân tích codebase, phần lớn tính năng này đã được implement từ trước. Kế hoạch này ghi lại kiến trúc đầy đủ và xác định phần việc còn thiếu cần triển khai.

---

## Technical Context

**Language/Version**: Node.js 20+, TypeScript 5.x (strict)

**Primary Dependencies**:
- Backend: Express 4.x, Prisma (ORM), ioredis, Zod
- Frontend: React 18+, React Router v6, TanStack Query, Axios, shadcn/ui, Tailwind CSS

**Storage**: PostgreSQL 15+ — bảng `tbl_settings` (đã có sẵn) lưu `system.maintenance_mode` và `system.maintenance_message`

**Testing**: Jest + Supertest (BE); Vitest + RTL (FE)

**Target Platform**: Docker Compose / Kubernetes

**Project Type**: Web application (fullstack monorepo — `backend/` + `frontend/`)

**Performance Goals**: Middleware phải kiểm tra trạng thái bảo trì trong < 50ms per request

**Constraints**: Không được gây latency đáng kể; đọc DB trực tiếp tại middleware (không cache ở giai đoạn 1; cache Redis có thể là cải tiến sau)

**Scale/Scope**: Áp dụng cho toàn bộ request đến Backend; đây là tính năng hạ tầng, không phải tính năng nghiệp vụ

---

## Constitution Check

| Principle | Status | Notes |
|-----------|--------|-------|
| P2 — Modular Monolith | ✅ PASS | Middleware nằm trong `common/middleware/`, không có module riêng; Settings module đã sẵn |
| P3 — Layered Architecture | ✅ PASS | Middleware → kiểm tra Setting repo trực tiếp (không cần Service layer cho read-only check) |
| P8 — Middleware chain | ✅ PASS | Express middleware pattern: placement sau auth parse, trước business routes |
| P12 — REST Standard | ✅ PASS | HTTP 503 với error code `MAINTENANCE_MODE` |
| P13 — Naming Convention | ✅ PASS | `maintenance.middleware.ts`, `maintenanceMiddleware` |
| P18 — Security Baseline | ✅ PASS | Token parsed lại để check bypass (không dùng `req.user` vì chạy trước auth middleware) |
| P19.4 — Dynamic Settings | ✅ PASS | Dùng bảng `tbl_settings` hiện có, `isPublic: true` cho frontend bootstrap |
| P19.3 — Permission-based | ✅ PASS | Check `maintenance.bypass` permission code, không check role name |

**Gates**: Không có vi phạm. Tính năng này hoàn toàn phù hợp với constitution.

---

## Architecture Design

### 3-Layer Protection

```
Layer 1: DB Setting
  tbl_settings
  key: 'system.maintenance_mode'  value: true/false  isPublic: true
  key: 'system.maintenance_message'  value: "..."   isPublic: true

         ↓ đọc khi request đến

Layer 2: Backend Middleware (maintenanceMiddleware)
  app.ts → app.use(maintenanceMiddleware)  ← TRƯỚC tất cả business routes
  
  Whitelist (luôn đi qua):
  - /api/v1/auth/**          ← đăng nhập vẫn được
  - /api/v1/settings/public  ← frontend lấy trạng thái bảo trì
  - /api/v1/health           ← monitoring
  - /api/docs                ← swagger docs
  - /uploads                 ← static files
  - /api/v1/i18n             ← i18n
  
  Request blocked → HTTP 503 MAINTENANCE_MODE
  Request bypass (có maintenance.bypass permission) → next()

         ↓ 503 về frontend

Layer 3: Frontend
  A. Axios Response Interceptor (client.ts)
     503 + errorCode=MAINTENANCE_MODE → window.location.href = '/maintenance'
  
  B. MaintenanceGuard (router.tsx)
     usePublicSettings() → system.maintenance_mode === true
     && !hasPermission('maintenance.bypass') → <Navigate to="/maintenance" />
  
  C. MaintenancePage.tsx
     Hiển thị thông báo, đọc system.maintenance_message từ public settings
```

### Data Flow: Enable Maintenance

```
Super Admin → Settings UI → toggle ON → Save
   → PATCH /api/v1/settings/system.maintenance_mode (value: true)
   → settingsService.updateSetting() → settingsRepo.upsert()
   → DB: system.maintenance_mode = true
   
Next request from Regular User:
   → maintenanceMiddleware reads DB → isMaintenance=true → check bypass → no
   → HTTP 503 { errorCode: 'MAINTENANCE_MODE' }
   → Axios interceptor → redirect /maintenance
```

---

## Project Structure

### Documentation (this feature)

```text
specs/004-maintenance-mode/
├── plan.md              ← This file
├── spec.md              ← Feature specification
├── research.md          ← (optional, not needed — no unknowns)
├── data-model.md        ← Settings entity only (no new tables)
└── checklists/
    └── requirements.md
```

### Source Code — State of Implementation

**Backend (FULLY IMPLEMENTED)**

```text
backend/src/
├── common/
│   └── middleware/
│       └── maintenance.middleware.ts   ✅ EXISTS — complete
├── modules/
│   └── settings/
│       ├── settings.repository.ts     ✅ findByKey() exists
│       └── settings.service.ts        ✅ updateSetting(), getPublicSettings() exist
├── app.ts                              ✅ maintenanceMiddleware already wired
└── prisma/
    └── seeds/
        ├── 01_permissions.ts          ✅ maintenance.bypass seeded
        └── 05_settings.ts             ✅ system.maintenance_mode, system.maintenance_message seeded
```

**Frontend (MOSTLY IMPLEMENTED — 1 gap)**

```text
frontend/src/
├── app/
│   └── router.tsx                     ✅ MaintenanceGuard + /maintenance route
├── pages/
│   └── MaintenancePage.tsx            ✅ EXISTS — shows custom message
├── shared/
│   └── api/
│       └── client.ts                  ✅ 503/MAINTENANCE_MODE interceptor
├── features/
│   └── settings/
│       ├── SystemSettingsForm.tsx     ✅ Has maintenance toggle in General panel
│       ├── SystemSettingsNav.tsx      ✅ Has 'maintenance' nav item
│       └── MaintenanceForm.tsx        ❌ MISSING — dedicated form for Maintenance sub-panel
└── pages/
    └── SettingsSystemPage.tsx         ⚠️  PARTIAL — renders ComingSoonPanel for 'maintenance' section
```

---

## Gaps to Implement

| # | Item | File | Status |
|---|------|------|--------|
| G1 | Dedicated Maintenance Settings Form | `frontend/src/features/settings/MaintenanceForm.tsx` | ❌ Cần tạo |
| G2 | Wire MaintenanceForm into SettingsSystemPage | `frontend/src/pages/SettingsSystemPage.tsx` | ❌ Cần cập nhật |

### G1 — MaintenanceForm.tsx

Component riêng cho tab "Bảo trì" trong System Settings. Giao diện:
- Toggle bật/tắt `system.maintenance_mode`
- Input thông điệp `system.maintenance_message` (hiện khi toggle ON)
- Warning alert khi toggle ON: "Cảnh báo: Bật chế độ bảo trì sẽ chặn tất cả người dùng"
- Save + Discard buttons

Pattern: Tương tự `SystemSettingsForm.tsx` — dùng `useSettings()` + `useUpdateSetting()`

### G2 — SettingsSystemPage.tsx

Thay `<ComingSoonPanel>` tại `activeItem === 'maintenance'` bằng `<MaintenanceForm />`.

---

## Implementation Steps (Ordered)

```text
Step 1 (Frontend): Create MaintenanceForm.tsx
  File: frontend/src/features/settings/MaintenanceForm.tsx
  Pattern: useSettings() → getBool/getVal → toggle + textarea → handleSave

Step 2 (Frontend): Update SettingsSystemPage.tsx
  Change: ComingSoonPanel for 'maintenance' → <MaintenanceForm />
  Import: import { MaintenanceForm } from '@features/settings/MaintenanceForm'

Step 3 (Verify): Manual smoke test
  - Super Admin bật maintenance → Regular User bị chặn
  - Super Admin tắt maintenance → Regular User vào được
  - Trang /maintenance hiển thị đúng message
```

---

## Complexity Tracking

Không có vi phạm constitution. Không cần tracking.

---

## Files to Create / Modify

| Action | File | Purpose |
|--------|------|---------|
| CREATE | `frontend/src/features/settings/MaintenanceForm.tsx` | Dedicated maintenance toggle + message form |
| MODIFY | `frontend/src/pages/SettingsSystemPage.tsx` | Render MaintenanceForm for maintenance section |

**Files NOT to touch** (already implemented, no changes needed):
- `backend/src/common/middleware/maintenance.middleware.ts`
- `backend/src/app.ts`
- `frontend/src/app/router.tsx`
- `frontend/src/pages/MaintenancePage.tsx`
- `frontend/src/shared/api/client.ts`
- `backend/prisma/seeds/01_permissions.ts`
- `backend/prisma/seeds/05_settings.ts`
