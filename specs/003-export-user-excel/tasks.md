# Tasks: Export User List to Excel

**Input**: Design documents from `specs/003-export-user-excel/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅ · contracts/export-api.md ✅

**Tests**: Không yêu cầu TDD trong spec — task test được gộp ở cuối mỗi phase.

**Kiến trúc cốt lõi**: `common/export/` (shared engine) + `common/storage/temp-file.ts` → `user/user.export.ts` (config) → controller (dynamic hybrid: sync ≤ 1,000 rows | BullMQ queue > 1,000 rows) → 3 routes.
Frontend: `shared/hooks/useExportFile.ts` (Axios + 202 polling) + `shared/ui/ExportButton.tsx` (3 states) → `UserTable`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác file, không phụ thuộc nhau)
- **[Story]**: Task thuộc user story nào (US1, US2, US3)

---

## Phase 1: Setup

**Purpose**: Cài đặt thư viện và chuẩn bị cấu trúc thư mục

- [ ] T001 Cài `exceljs` vào backend: `cd backend && npm install exceljs`
- [ ] T002 Tạo thư mục `backend/src/common/export/` (shared XLSX engine)
- [ ] T003 Tạo thư mục `backend/src/common/storage/` (temp file store)
- [ ] T004a Tạo thư mục `frontend/src/shared/hooks/` nếu chưa tồn tại
- [ ] T004b Thêm `/tmp/exports/` vào `.gitignore` và `.dockerignore` của backend

**Checkpoint**: `exceljs` xuất hiện trong `backend/package.json`; thư mục `common/export/` và `common/storage/` tồn tại.

---

## Phase 2: Foundational — Common Export Engine

**Purpose**: Xây dựng engine XLSX dùng chung — **PHẢI hoàn thành trước khi làm bất kỳ User Story nào**

**⚠️ CRITICAL**: US1, US2, US3 đều phụ thuộc vào phase này.

- [ ] T005 [P] Tạo `backend/src/common/export/export.types.ts` — `ExportConfig<T>`, `ColumnDef<T>`, `ExportFilters`, `ExportResult` (xem data-model.md)
- [ ] T006 Tạo `backend/src/common/export/excel.builder.ts` — `buildExcel<T>(config, filters?)` dùng `exceljs` (phụ thuộc T005)
- [ ] T007 Tạo `backend/src/common/export/index.ts` — re-export tất cả public types + `buildExcel` (phụ thuộc T005, T006)
- [ ] T008 [P] Tạo `backend/src/common/storage/temp-file.ts` — `tempFileStore.save/get/delete/purgeExpired()` dùng `/tmp/exports/` disk (xem plan.md §Temp File Store)
- [ ] T009 [P] Thêm path aliases vào `backend/tsconfig.json`: `@common/export` → `src/common/export`, `@common/storage` → `src/common/storage`

**Checkpoint**: `npx tsc --noEmit` — zero errors trong `common/export/` và `common/storage/`.

---

## Phase 3: User Story 1 — Export Full User List (Priority: P1) 🎯 MVP

**Goal**: Admin click "Export Excel" → với ≤ 1,000 users: file tải ngay (sync); với > 1,000 users: toast "đang xử lý" + download khi job xong. File `.xlsx` gồm 6 cột: STT / Họ tên / Email / Trạng thái / Vai trò / Ngày tạo.

**Independent Test**:
- `GET /api/v1/users/export` với ≤ 1,000 users → `200` + binary xlsx
- `GET /api/v1/users/export` với > 1,000 users → `202` + `{ jobId, statusUrl }` → poll status → `completed` → download

### Backend — Repository

- [ ] T010 [P] [US1] Thêm `countUsersForExport(filters?)` + `listAllUsersForExport(filters?)` vào `backend/src/modules/user/user.repository.ts` — `countUsersForExport` trả `number` (COUNT query nhanh); `listAllUsersForExport` giống `listUsers()` nhưng bỏ `skip/take`, thêm `take: 50_000` (hard cap), include `userRoles → role`; export constants `EXPORT_MAX_ROWS = 50_000`, `EXPORT_SYNC_THRESHOLD = 1_000` (xem plan.md §Repository Methods)
- [ ] T011 [P] [US1] Tạo `backend/src/modules/user/user.export.ts` — `userExportConfig: ExportConfig<UserSummary>` với 6 cột, `formatStatus()` (VI), `formatDateVN()` (DD/MM/YYYY), fetcher gọi `listAllUsersForExport` (xem plan.md §User Export Config)
- [ ] T012 [P] [US1] Thêm `ExportQuerySchema` vào `backend/src/modules/user/user.schema.ts` — `z.object({ search: z.string().optional(), status: z.enum(['active','suspended','banned']).optional() })` (P27, xem plan.md §Zod Schema)

### Backend — Job Handler & Temp Store

- [ ] T013 [US1] Tạo `backend/src/modules/user/user.jobs.ts` — BullMQ handler `'user.export'`: nhận `{ actorId, filters, estimatedRows }`, gọi `buildExcel(userExportConfig, filters)`, lưu vào `tempFileStore.save(job.id, buffer, filename)`, gọi `auditLog` (phụ thuộc T010, T011, T008 — temp store)
- [ ] T014 [US1] Đăng ký `userJobs` vào `backend/src/common/queue/worker.ts` — merge `userJobs` vào job handler map (phụ thuộc T013)

### Backend — Controller & Routes

- [ ] T015 [US1] Thêm 3 handlers vào `backend/src/modules/user/user.controller.ts`: `exportUsers()` (hybrid — COUNT → sync hoặc 202+enqueue), `getExportStatus()`, `downloadExport()` (phụ thuộc T010, T011, T012, T013, T008)
- [ ] T016 [US1] Đăng ký 3 routes trong `backend/src/modules/user/user.routes.ts` — **đặt trước `/:id`**:
  - `GET /users/export` + `validate({ query: ExportQuerySchema })` + `requirePermission('user.export')`
  - `GET /users/export/:jobId/status` + `requirePermission('user.export')`
  - `GET /users/export/:jobId/download` + `requirePermission('user.export')`
  (phụ thuộc T015)

### Backend — Cleanup Cron

- [ ] T017 [US1] Thêm cron job `cleanup.export-temp-files` vào `backend/src/jobs/scheduler.ts` — schedule `'0 * * * *'`; handler gọi `tempFileStore.purgeExpired(3600)` (phụ thuộc T008)

### Seeds — Permission mới

- [ ] T018 [P] [US1] Thêm entry `{ code: 'user.export', module: 'user', action: 'export', description: 'Export user list to Excel' }` vào `backend/prisma/seeds/04_permissions.ts`
- [ ] T019 [US1] Cập nhật `backend/prisma/seeds/03_role-permissions.ts` — thêm `user.export` cho `SUPER_ADMIN` và `ADMIN` (phụ thuộc T018)
- [ ] T020 [US1] Chạy seed: `cd backend && npx ts-node prisma/seed.ts` — verify permission tồn tại trong DB (phụ thuộc T018, T019)

### Frontend

- [ ] T021 [P] [US1] Tạo `frontend/src/shared/hooks/useExportFile.ts` — Axios `responseType: 'arraybuffer'` + `validateStatus: (s) => s === 200 || s === 202`; detect 200 → `triggerDownload()`; detect 202 → parse JSON từ arraybuffer → `setState('queued')` + toast info + `setInterval` poll mỗi 2s; khi poll `completed` → download từ `downloadUrl`; khi `failed` → `toast.error` (xem plan.md §useExportFile Hook)
- [ ] T022 [P] [US1] Tạo `frontend/src/shared/ui/ExportButton.tsx` — nhận `{ url, filename, params?, label?, className? }`; 3 states: idle (Download icon), downloading (loading spinner), queued (Clock icon + "Đang xử lý..."); disabled khi không idle (xem plan.md §ExportButton Component) (phụ thuộc T021)
- [ ] T023 [US1] Thêm `<ExportButton>` vào `frontend/src/features/user-management/UserTable.tsx` — wrap trong `<Can permission="user.export">` guard; đặt cùng hàng nút filter (phụ thuộc T022)

**Checkpoint US1**:
- Sync: DB có ≤ 1,000 users → click Export → download ngay (≤ 2s)
- Async: seed thêm users vượt 1,000 → click Export → toast "đang xử lý" → button hiện Clock → sau vài giây download tự động → toast success
- 403: token không có `user.export` → route trả 403

---

## Phase 4: User Story 2 — Export Filtered List (Priority: P2)

**Goal**: Khi admin đang filter theo status hoặc search term, export chỉ chứa user khớp filter — cả sync lẫn async path đều nhận đúng filters.

**Independent Test**: Filter "Suspended" → Export → file/job chỉ có suspended users. Search "nguyen" → Export → chỉ khớp.

### Backend

- [ ] T024 [US2] Verify `countUsersForExport(filters)` + `listAllUsersForExport(filters)` trong `user.repository.ts` đã nhận `search` + `status` từ T010 — nếu chưa có WHERE clause cho filters, bổ sung: `where: { deletedAt: null, ...(filters?.status && { status: filters.status }), ...(filters?.search && { OR: [{ firstName: { contains: filters.search }}, { email: { contains: filters.search }}] }) }` (phụ thuộc T010)
- [ ] T025 [US2] Verify `exportUsers()` controller truyền đúng `{ search, status }` từ validated query params vào cả COUNT và `buildExcel` — không có magic string, dùng `ExportQuery` type (phụ thuộc T015, T012)

### Frontend

- [ ] T026 [US2] Cập nhật `UserTable.tsx` — đọc `searchTerm` và `statusFilter` từ component state (hoặc URL search params), truyền vào `<ExportButton params={{ search: searchTerm || undefined, status: statusFilter || undefined }} />` (phụ thuộc T023)
- [ ] T027 [US2] Verify `useExportFile.ts` — `cleanParams` đã lọc bỏ `undefined`/`''` trước khi serialize thành Axios params (xem plan.md §useExportFile) (phụ thuộc T021)

**Checkpoint US2**: Filter "Suspended" → Export → sync hoặc async tùy row count — file chỉ có suspended users.

---

## Phase 5: User Story 3 — Loading State + Toast Feedback (Priority: P3)

**Goal**: Cả 3 states (idle/downloading/queued) hiển thị đúng UX. Toast info khi queue. Toast success với row count. Toast error mô tả.

**Independent Test**: Sync path: throttle network → button loading spinner → download → toast success. Async path (> 1,000 rows): button → Clock icon + "Đang xử lý..." (không disable hẳn nhưng locked) → download tự động → toast success.

- [ ] T028 [US3] Verify `ExportButton.tsx` — 3 states wired đúng: `idle` (Download icon, clickable), `downloading` (loading spinner, disabled), `queued` (Clock icon + "Đang xử lý...", disabled); không cho double-click (phụ thuộc T022)
- [ ] T029 [US3] Verify `useExportFile.ts` sync path — `triggerDownload()` đọc `res.headers['x-export-count']`; `toast.success()` hiển thị count; `setState('idle')` ở `finally` đúng nơi (phụ thuộc T021)
- [ ] T030 [US3] Verify `useExportFile.ts` async path — `toast.info()` hiển thị `estimatedRows` + `estimatedSeconds`; polling interval 2s; khi job `completed` → `triggerDownload()` + `toast.success(rowCount)` + `setState('idle')`; khi job `failed` → `toast.error(error)` + `setState('idle')` + `stopPolling()` (phụ thuộc T021)
- [ ] T031 [US3] Test error case thủ công: đổi URL thành `/api/v1/users/export-invalid` → verify toast error với message rõ → đổi lại

**Checkpoint US3**: Sync path: idle → downloading → success toast. Async path: idle → queued (Clock) → success toast sau vài giây.

---

## Phase 6: Polish, Tests & Cross-Cutting Concerns

**Purpose**: Tests (P17), Swagger docs, TypeScript check, curl validation

### Tests (P17 — bắt buộc)

- [ ] T032 [P] Viết unit test `backend/src/common/export/excel.builder.test.ts` — (a) rowCount đúng, (b) empty fetcher → buffer non-null (header-only), (c) `format()` fn applied. Chạy `npx jest excel.builder` — GREEN
- [ ] T033 [P] Viết Supertest `backend/tests/integration/user-export.test.ts` — (a) `GET /users/export` với ADMIN token → 200 hoặc 202 (tùy seed count), (b) 401 không có token, (c) 403 token thiếu `user.export`, (d) 422 khi mock count > 50,000, (e) `GET /users/export/:jobId/status` → 404 jobId không tồn tại. Chạy `npx jest user-export` — GREEN
- [ ] T034 Chạy coverage: `cd backend && npx jest --coverage --collectCoverageFrom='src/common/export/**,src/common/storage/**'` — `excel.builder.ts` + `temp-file.ts` ≥ 80% lines. Paste output vào PR

### Docs & Polish

- [ ] T035 [P] Thêm Swagger comments cho 3 routes trong `backend/src/modules/user/user.routes.ts` — `GET /users/export` (200 xlsx | 202 jobId | 422 too-large), `GET /users/export/:jobId/status`, `GET /users/export/:jobId/download`
- [ ] T036 [P] Export `ExportButton` từ `frontend/src/shared/ui/index.ts`
- [ ] T037 Chạy TypeScript check: `cd backend && npx tsc --noEmit` + `cd frontend && npx tsc --noEmit` — zero new errors
- [ ] T038 Validate curl: lấy token → `curl -H "Authorization: Bearer $TOKEN" .../users/export` → verify 200 (file) hoặc 202 (json jobId) → nếu 202 poll `/status` → download

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup)
  └── Phase 2 (Foundational — engine + temp store)
        ├── Phase 3 (US1 — Hybrid export: sync + async + 3 routes + frontend)  ← MVP
        │     └── Phase 4 (US2 — Filter wiring)
        │           └── Phase 5 (US3 — UX Polish: states + toast)
        │                 └── Phase 6 (Polish — tests + docs + TS check)
        └── (Phase 6 tests có thể chạy song song với Phase 5 nếu unit tests)
```

### Parallel Opportunities trong từng Phase

**Phase 2**: T005+T008+T009 song song; T006 sau T005; T007 sau T005+T006

**Phase 3**:
- Song song ngay: T010, T011, T012, T018, T021, T022
- T013 sau T010+T011+T008; T014 sau T013
- T015 sau T010+T011+T012+T013
- T016 sau T015
- T019 sau T018; T020 sau T019
- T023 sau T022
- T017 sau T016 (cron — independent)

**Phase 4**: T024+T025 song song; T026+T027 song song

**Phase 6**: T032+T033+T035+T036 song song; T034 sau T032; T037 sau T036; T038 sau T037

---

## Parallel Example: Phase 3 (US1 — Hybrid)

```
Lúc bắt đầu Phase 3 — khởi chạy song song:
  Agent A: T010 — repository (count + listAll + constants)
  Agent B: T011 — userExportConfig
  Agent C: T012 — ExportQuerySchema (Zod)
  Agent D: T018 — permission seed entry
  Agent E: T021 — useExportFile hook (Axios + polling)
  Agent F: T022 — ExportButton (3 states)

Khi T010 + T011 + T008(temp-store) hoàn thành:
  → T013: user.jobs.ts BullMQ handler
  → T014: register userJobs in worker (sau T013)

Khi T010+T011+T012+T013 hoàn thành:
  → T015: hybrid controller (exportUsers + getStatus + download)
  → T016: 3 routes (sau T015)

Khi T018 xong: T019 → T020 (seeds)
Khi T021+T022 xong: T023 (wire ExportButton vào UserTable)
T017: cron job — independent, bất cứ lúc nào
```

---

## Implementation Strategy

### MVP (US1 sync path first — khoảng 3 giờ)

1. Phase 1+2: Setup + engine (~30 phút)
2. Phase 3 sync path only: T010→T011→T015(sync branch only)→T016→T018→T019→T020→T021(sync only)→T022→T023
3. **STOP và VALIDATE**: curl export với ≤ 1,000 users → file về đúng
4. Ship sync MVP — admin có thể export ngay

### Thêm async path (thêm 2-3 giờ)

- T012 (Zod), T008 (temp store), T013 (jobs), T014 (worker), T015 (async branch), T017 (cron), T021 (polling), T030 (verify)

### Full feature + polish (thêm 1-2 giờ)

- Phase 4 (filter): ~30 phút
- Phase 5 (UX verify): ~30 phút
- Phase 6 (tests + docs): ~1 giờ

### Tái sử dụng cho module khác (zero boilerplate)

```
1. Viết [module].export.ts (~30 dòng ExportConfig<T>)
2. Thêm countForExport() + listAllForExport() vào repository
3. Thêm 3 handlers vào controller (copy template từ quickstart.md)
4. Đăng ký [module].jobs.ts vào worker
→ buildExcel() engine + tempFileStore + hybrid controller pattern đã sẵn
```

---

## Notes

- `[P]` = different files, no dependencies within same phase
- Routes `/users/export*` **PHẢI đặt trước** `/users/:id` — Express sẽ match "export" như UUID nếu đặt sau
- `__index` key → ExcelBuilder tự xử lý thành row number (1-based); `format()` fn của col này bị ignore
- Axios `validateStatus: (s) => s === 200 || s === 202` cần thiết — mặc định Axios throw trên 4xx/5xx nhưng không throw trên 202
- Polling `setInterval` phải được `clearInterval` (stored in `useRef`) khi component unmount hoặc khi job kết thúc — memory leak nếu không clear
- Seed phải chạy lại sau T018/T019 để permission có trong DB
- `EXPORT_SYNC_THRESHOLD = 1_000` là constant trong repository — dễ thay đổi mà không phải sửa nhiều chỗ
