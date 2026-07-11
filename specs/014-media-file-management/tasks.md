---
description: "Task list for Media & File Management upgrades (014)"
---

# Tasks: Media & File Management — Upgrade Roadmap

**Input**: Design documents from `specs/014-media-file-management/`

**Status Note**: The core implementation (US1–US7 from spec.md) is **already complete**.
This task list covers the **future upgrade phases** from `plan.md` (Phases D–K) and `research.md`.
Tasks are numbered from T001 and organised by upgrade user story priority.

**Tests**: Integration and unit tests are flagged explicitly in Phase N (Polish).

---

## Already Implemented — Reference Summary

The following user stories from `spec.md` are fully implemented:

- [X] **US1** — Upload Files to a Folder (backend + frontend ✅)
- [X] **US2** — Browse & Search Files (backend + frontend ✅)
- [X] **US3** — Manage Folders: Create, Rename, Delete (backend + frontend ✅)
- [X] **US4** — Rename and Move Files (backend + frontend ✅)
- [X] **US5** — Delete Files (provider-aware ✅)
- [X] **US6** — Configure Storage Provider (admin UI + Redis cache ✅)
- [X] **US7** — Media Picker cross-module dialog ✅
- [X] **Phase E** — Presigned URL: backend route `GET /api/v1/files/:id/url` + `useFilePresignedUrl` hook ✅
- [X] **Phase F** — Bulk Operations: `POST /api/v1/files/bulk-delete`, `POST /api/v1/files/bulk-move`, frontend bulk toolbar + BulkMoveModal ✅
- [X] **Phase H** — Video/Audio MIME type upload + preview player in FilePreviewModal ✅

---

## Format: `[ID] [P?] [Story] Description with file path`

- **[P]**: Can run in parallel (different files, no cross-task dependencies)
- **[US8–US14]**: Upgrade user story label (maps to future plan.md phases)

---

## Phase 3: US8 — GCS Storage Adapter (Priority: P1 / HIGH)

**Goal**: Fully implement Google Cloud Storage adapter so GCS is production-ready.
Currently the adapter is a stub that throws `Error('GCS adapter not implemented')` on every call.

**Independent Test**: Configure `STORAGE_PROVIDER=gcs` in env, upload a file, verify it lands in the GCS bucket and the public URL is accessible. Delete the file and verify it is removed from the bucket.

### Implementation for US8

- [X] T001 [US8] Add GCS environment variables (`GCS_BUCKET`, `GCS_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`) to `backend/src/config/env.config.ts`
- [X] T002 [US8] Implement `GcsFileStorageAdapter.upload()` using `@google-cloud/storage` bucket.file(key).save() in `backend/src/modules/storage/adapters/gcs.adapter.ts`
- [X] T003 [US8] Implement `GcsFileStorageAdapter.delete()` using bucket.file(storagePath).delete() in `backend/src/modules/storage/adapters/gcs.adapter.ts`
- [X] T004 [US8] Implement `GcsFileStorageAdapter.getUrl()` — return public URL if bucket is public, else empty string (presigned URL path) in `backend/src/modules/storage/adapters/gcs.adapter.ts`
- [X] T005 [US8] Implement `GcsFileStorageAdapter.generatePresignedUrl()` using `file.getSignedUrl({action: 'read', expires: ...})` in `backend/src/modules/storage/adapters/gcs.adapter.ts`
- [X] T006 [US8] Ensure GCS factory branch in `backend/src/modules/storage/storage.factory.ts` passes GCS credentials from env config instead of throwing
- [X] T007 [P] [US8] Add GCS provider credentials fields (bucket, projectId, keyPath) to `frontend/src/features/settings/StorageConfigForm.tsx` — show only when provider = 'gcs'
- [X] T008 [P] [US8] Add GCS credential setting seed keys (`storage.gcs_bucket`, `storage.gcs_project_id`, `storage.gcs_key_path`) to `backend/prisma/seeds/` settings seeder

**Checkpoint**: US8 complete — GCS provider is production-ready and switchable via admin settings.

---

## Phase 4: US9 — Presigned URL Frontend Integration (Priority: P1 / HIGH)

**Goal**: Files with `publicUrl: null` (private S3 without custom endpoint, private GCS bucket) are
still viewable in the UI via presigned URL fallback. The `useFilePresignedUrl` hook already exists
but is not yet wired to any display component.

**Independent Test**: Configure private S3 (no custom endpoint, so publicUrl = null). Upload a file.
Verify the thumbnail, preview modal, and download link all work via presigned URL.

### Implementation for US9

- [X] T009 [US9] Update `FileCard.tsx` grid thumbnail: when `file.publicUrl` is null, fetch presigned URL via `useFilePresignedUrl(file.id)` and use it as the `<img src>` in `frontend/src/features/media-library/FileCard.tsx`
- [X] T010 [US9] Update `FilePreviewModal.tsx` image/PDF/video/audio src: when `file.publicUrl` is null, use presigned URL from `useFilePresignedUrl(file.id)` in `frontend/src/features/media-library/FilePreviewModal.tsx`
- [X] T011 [US9] Update download `<a href>` in `FileCard.tsx` context menu: when `file.publicUrl` is null, open presigned URL for download in `frontend/src/features/media-library/FileCard.tsx`
- [X] T012 [P] [US9] Update `MediaPickerDialog.tsx` file list thumbnails: when `file.publicUrl` is null, use presigned URL for image preview in `frontend/src/shared/ui/MediaPickerDialog.tsx`

**Checkpoint**: US9 complete — private S3/GCS files are fully accessible via presigned URLs in the UI.

---

## Phase 5: US10 — Folder Move / Re-parent (Priority: P2 / MEDIUM)

**Goal**: Users can move a folder to a different parent folder. The service must detect cycles
(cannot move a folder into its own descendant) and recalculate subtree depths.

**Independent Test**: Create a 3-level tree (A → B → C). Move B into a root-level folder D. Verify
B's parent becomes D, C still appears under B, and depth limits are re-enforced.

### Implementation for US10 — Backend

- [X] T013 [US10] Add Zod schema for move endpoint body `{targetParentId: string | null}` in `backend/src/modules/storage/folder/folder.schema.ts`
- [X] T014 [US10] Implement `getAllDescendantIds(id: string)` helper in `backend/src/modules/storage/folder/folder.repository.ts` — BFS walk for cycle detection
- [X] T015 [US10] Implement `moveFolderInDb(id: string, targetParentId: string | null)` in `backend/src/modules/storage/folder/folder.repository.ts` (update parent_id)
- [X] T016 [US10] Implement `moveFolder(id, targetParentId)` in `backend/src/modules/storage/folder/folder.service.ts`:
  - Validate target folder exists (if not null)
  - Cycle detection: targetParentId must not be a descendant of id
  - Depth recalculation: compute new depth of entire subtree, reject if > FOLDER_MAX_DEPTH
  - Call repository.moveFolderInDb
- [X] T017 [US10] Add `moveFolder` controller method to `backend/src/modules/storage/folder/folder.controller.ts`
- [X] T018 [US10] Add route `PATCH /api/v1/folders/:id/move` with `requirePermission('storage.manage')` in `backend/src/modules/storage/folder/folder.routes.ts`

### Implementation for US10 — Frontend

- [X] T019 [P] [US10] Add `useMoveFolder(id: string)` mutation hook in `frontend/src/entities/folder/folder.api.ts`
- [X] T020 [US10] Add "Move folder" option in `FolderTree.tsx` folder context menu (three-dot menu) in `frontend/src/features/media-library/FolderTree.tsx`
- [X] T021 [US10] Create `FolderMoveModal.tsx` — folder picker dialog with cycle-safe filtering (cannot select self or own descendants) in `frontend/src/features/media-library/FolderMoveModal.tsx`

**Checkpoint**: US10 complete — folders can be re-parented; the sidebar tree updates immediately.

---

## Phase 6: US11 — Image Thumbnail Generation (Priority: P2 / MEDIUM)

**Goal**: On upload of any `image/*` file, a 300×300 thumbnail is generated and stored.
FileCard grid view uses the thumbnail URL for fast loading; FilePreviewModal uses the full image.

**Independent Test**: Upload a 5 MB JPEG. Verify `thumbnailUrl` is set in the API response, the
grid card loads a small thumbnail (fast), and the preview modal shows the full image.

### Implementation for US11 — Backend

- [X] T022 [US11] Install `sharp` in backend: run `cd backend && npm install sharp && npm install -D @types/sharp`
- [X] T023 [US11] Create migration file: run `bash scripts/scaffold/migration.sh add_file_thumbnail_columns` from repo root
- [X] T024 [US11] Add `thumbnail_path String?` and `thumbnail_url String?` columns to `tbl_files` model in `backend/prisma/schema.prisma`
- [X] T025 [US11] Run migration: `cd backend && npx prisma migrate dev --name add_file_thumbnail_columns`
- [X] T026 [US11] Add `generateThumbnail(buffer: Buffer): Promise<Buffer>` utility using `sharp` (300×300 crop, WebP) in `backend/src/common/utils/file.util.ts`
- [X] T027 [US11] Integrate thumbnail generation in upload flow in `backend/src/modules/storage/storage.service.ts`:
  - If mimeType starts with `image/`, call `generateThumbnail`
  - Store thumbnail via adapter with `_thumb` suffix or separate UUID subdir
  - Set `thumbnailPath` and `thumbnailUrl` on the stored record
- [X] T028 [US11] Update `backend/src/modules/storage/storage.types.ts` — add `thumbnailPath?: string` and `thumbnailUrl?: string` to `StoredFile` and `FileMeta`
- [X] T029 [US11] Update `backend/src/modules/storage/storage.repository.ts` create and list queries to include thumbnail fields in returned `FileMeta`
- [X] T030 [US11] Update delete flow in `backend/src/modules/storage/storage.service.ts` to also delete the thumbnail file from storage (same provider as parent file)

### Implementation for US11 — Frontend

- [X] T031 [P] [US11] Add `thumbnailUrl?: string` to `FileMeta` type in `frontend/src/entities/file/file.types.ts`
- [X] T032 [US11] Update `FileCard.tsx` to use `file.thumbnailUrl ?? file.publicUrl` for the grid `<img src>` in `frontend/src/features/media-library/FileCard.tsx`

**Checkpoint**: US11 complete — image grid loads fast via thumbnails; original quality available in preview.

---

## Phase 7: US12 — Pagination + Storage Stats (Priority: P2 / MEDIUM)

**Goal**: Large libraries no longer truncate at 50 files (load-more button shows all results).
Admin settings page shows total storage used, file count, and breakdown by provider.

**Independent Test (Pagination)**: Upload 60 files. Verify first page shows 20-50, "Load More"
shows remaining, eventually all 60 are visible. **Independent Test (Stats)**: Call
`GET /api/v1/admin/storage/stats` and verify totals match file and folder counts.

### Pagination — Backend

- [X] T033 [US12] Add optional `cursor` query param to file list route in `backend/src/modules/storage/storage.routes.ts` (use file `id` as cursor)
- [X] T034 [US12] Implement cursor-based pagination in `backend/src/modules/storage/storage.repository.ts` — add `where: { id: { gt: cursor } }` + return `{ data: FileMeta[], nextCursor: string | null }`
- [X] T035 [US12] Update `backend/src/modules/storage/storage.service.ts` list method to pass cursor to repository and return `nextCursor` in response

### Pagination — Frontend

- [X] T036 [US12] Add `useInfiniteFiles` hook using `useInfiniteQuery` in `frontend/src/entities/file/file.api.ts` (use `nextCursor` as `pageParam`)
- [X] T037 [US12] Update `frontend/src/pages/MediaLibraryPage.tsx` to use `useInfiniteFiles`, replace static file list with paginated + "Load More" button

### Storage Stats — Backend

- [X] T038 [P] [US12] Add storage stats aggregation method in `backend/src/modules/storage/storage.repository.ts` — query total file count, total bytes, grouped by provider and mime category
- [X] T039 [P] [US12] Add `getStorageStats` controller method to `backend/src/modules/storage/storage.controller.ts`
- [X] T040 [P] [US12] Add `GET /api/v1/admin/storage/stats` route with `requirePermission('storage.manage')` in `backend/src/modules/storage/storage.routes.ts`

### Storage Stats — Frontend

- [X] T041 [P] [US12] Add `useStorageStats()` hook in `frontend/src/entities/file/file.api.ts`
- [X] T042 [P] [US12] Add storage stats summary panel (total files, total size, by provider) to `frontend/src/features/settings/StorageConfigForm.tsx`

**Checkpoint**: US12 complete — no more file list truncation; admins see storage usage at a glance.

---

## Phase 8: US13 — Storage Quotas (Priority: P3 / LOW)

**Goal**: Per-user storage usage is tracked and a configurable quota limits total upload volume per user.

**Independent Test**: Set quota to 5 MB for a test user, upload 6 MB of files, verify the 6th upload
is rejected with a quota-exceeded error.

### Implementation for US13

- [X] T043 [US13] Create migration: run `bash scripts/scaffold/migration.sh add_user_storage_quota` from repo root
- [X] T044 [US13] Add `storage_used_bytes BigInt?` column to `tbl_users` model in `backend/prisma/schema.prisma`
- [X] T045 [US13] Run migration: `cd backend && npx prisma migrate dev --name add_user_storage_quota`
- [X] T046 [US13] Add `StorageUsed` and `StorageFreed` to domain events map in `backend/src/common/events/domain-events.ts` with payload `{userId: string, bytes: number}` — **do NOT call user.repository from storage module directly (P2 violation); use Domain Event pattern instead**
- [X] T047 [US13] Emit `StorageUsed` event after successful upload in `backend/src/modules/storage/storage.service.ts` (emit AFTER await, outside any transaction)
- [X] T048 [US13] Emit `StorageFreed` event after successful delete in `backend/src/modules/storage/storage.service.ts` (emit AFTER await)
- [X] T049 [US13] Add listener in user module `backend/src/modules/user/user.listeners.ts`: on `StorageUsed` → atomically increment `storage_used_bytes`; on `StorageFreed` → atomically decrement (min 0). Register listener in `backend/src/modules/user/index.ts` boot
- [X] T050 [US13] Add quota limit check before upload in `backend/src/modules/storage/storage.service.ts` — call `getUserById(userId)` via user barrel (`user/index.ts`) to read `storage_used_bytes`, then reject with `STORAGE_QUOTA_EXCEEDED` (422) if `used + fileSize > globalQuota`; read `globalQuota` from `getSetting('storage.default_quota_bytes')` via settings barrel
- [X] T051 [P] [US13] Add global default quota setting (`storage.default_quota_bytes`) to `backend/prisma/seeds/` settings seeder (default: 0 = unlimited)
- [X] T052 [P] [US13] Add per-user storage quota display (used / total) to admin user management UI in `frontend/src/pages/UsersPage.tsx` or user detail panel

**Checkpoint**: US13 complete — per-user storage is bounded; quota-exceeded uploads are rejected.

---

## Phase 9: US14 — Public Share Links (Priority: P3 / LOW)

**Goal**: Any file can be shared via a time-limited public URL (token-based) without requiring
the recipient to have an account. Admins can revoke share links.

**Independent Test**: Create a share link for a private file. Open the `/share/:token` URL in an
incognito browser without login. Verify the file downloads. Revoke the link. Verify it returns 410.

### Implementation for US14

- [X] T053 [US14] Create migration: run `bash scripts/scaffold/migration.sh add_file_share_links` from repo root
- [X] T054 [US14] Add `tbl_file_share_links` Prisma model (id, file_id FK, token VARCHAR(64) UNIQUE, expires_at TIMESTAMPTZ, created_by FK, revoked_at TIMESTAMPTZ?) to `backend/prisma/schema.prisma`
- [X] T055 [US14] Run migration: `cd backend && npx prisma migrate dev --name add_file_share_links`
- [X] T056 [US14] Create `backend/src/modules/storage/share.repository.ts` — createShareLink, findByToken, revokeToken
- [X] T057 [US14] Create `backend/src/modules/storage/share.service.ts` — generate 64-char cryptographic token, set expiry (default 7 days), validate token (not revoked, not expired), resolve to file + presigned URL or direct URL
- [X] T058 [US14] Add `POST /api/v1/files/:id/share` with `requirePermission('storage.manage')` in `backend/src/modules/storage/storage.routes.ts`
- [X] T059 [US14] Add `DELETE /api/v1/files/:id/share/:token` (revoke) route in `backend/src/modules/storage/storage.routes.ts`
- [X] T060 [US14] Add public `GET /share/:token` route mounted in `backend/src/app.ts` **before** auth middleware as a separate public router. Serving strategy: always 302-redirect to the file's direct URL (local) or presigned URL (S3/GCS). Returns 410 Gone if revoked, 404 if token unknown, 410 if expired.
- [X] T061 [P] [US14] Add `useCreateShareLink` and `useRevokeShareLink` hooks in `frontend/src/entities/file/file.api.ts`
- [X] T062 [US14] Add "Share link" context menu item in `FileCard.tsx` — opens modal with copyable URL + expiry date in `frontend/src/features/media-library/FileCard.tsx`
- [X] T063 [US14] Create `FileShareModal.tsx` — displays share URL, copy-to-clipboard button, expiry date, and revoke button in `frontend/src/features/media-library/FileShareModal.tsx`

**Checkpoint**: US14 complete — time-limited shareable URLs are generated, copied, and revokable.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Tests, documentation, constitution compliance fixes, and validation across all completed upgrade stories.

### Constitution Compliance (address before or during US implementation)

- [X] T064 Add migration for missing P9 mandatory columns: run `bash scripts/scaffold/migration.sh add_storage_audit_columns` — add `updated_by UUID?` to `tbl_files` and `created_by UUID?` + `updated_by UUID?` to `tbl_folders` in `backend/prisma/schema.prisma`; run `cd backend && npx prisma migrate dev --name add_storage_audit_columns`
- [X] T065 Fix i18n P16.1 violation in `frontend/src/features/media-library/BulkMoveModal.tsx` — replace hardcoded strings with `t('ui.media.bulkMove.title', {count})`, `t('ui.media.bulkMove.pending')`, `t('ui.media.bulkMove.confirm')` and add corresponding keys to `backend/src/locales/en.json`, `vi.json`, `fr.json`

### Tests & Documentation

- [X] T066 [P] Integration test for GCS adapter: test upload, delete, presigned URL generation in `backend/tests/integration/storage.routes.test.ts`
- [X] T067 [P] Integration test for folder move: cycle detection, depth enforcement, valid re-parent in `backend/tests/integration/storage.routes.test.ts`
- [X] T068 [P] Unit test for thumbnail generation: JPEG input → 300×300 WebP output, correct buffer size in `backend/tests/unit/file.util.test.ts`
- [X] T069 [P] Integration test for storage stats endpoint: verify totals are accurate after upload/delete in `backend/tests/integration/storage.routes.test.ts`
- [X] T070 [P] Integration test for share link: create → access → revoke → 410 in `backend/tests/integration/storage.routes.test.ts`
- [X] T071 [P] Unit tests for existing storage adapter edge cases (filesystem errors, S3 connection failure, MIME validation exhaustive matrix) to close P17 coverage gap in `backend/tests/unit/storage.service.test.ts`
- [X] T072 [P] Update OpenAPI spec with new endpoints (folder move, storage stats, share links, storage quotas) in `specs/014-media-file-management/contracts/openapi-storage.yaml`
- [X] T073 Run quickstart.md scenarios A–I to validate existing + new implementation
- [X] T074 Update `docs/CHANGELOG.md` with all upgrade features (GCS, thumbnails, folder move, pagination, stats, quotas, share links)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 3 (US8 — GCS)**: Independent, can start immediately
- **Phase 4 (US9 — Presigned URL frontend)**: Independent, can start immediately (hook already exists)
- **Phase 5 (US10 — Folder Move)**: Independent
- **Phase 6 (US11 — Thumbnails)**: Independent; T022 (npm install sharp) must complete before T026–T030
- **Phase 7 (US12 — Pagination + Stats)**: Independent for stats; T033–T035 must complete before T036–T037
- **Phase 8 (US13 — Quotas)**: Independent; migration must run before service changes
- **Phase 9 (US14 — Share Links)**: Independent; migration must run before service/routes
- **Phase N (Polish)**: Depends on all desired upgrade stories complete

### User Story Dependencies (Upgrade Phases)

- **US8 (GCS)**: No dependencies on other upgrade stories
- **US9 (Presigned URL frontend)**: No dependency — hook already exists, just needs wiring
- **US10 (Folder Move)**: No dependency — folder service is already complete for other operations
- **US11 (Thumbnails)**: No dependency — local adapter already supports arbitrary file upload
- **US12 (Pagination + Stats)**: No dependency — existing list endpoint is extended
- **US13 (Quotas)**: US8 (GCS) should be done first so quota tracks all providers accurately
- **US14 (Share Links)**: US9 (presigned URL wiring) should be done first (share links use presigned URLs for private files)

### Within Each Upgrade Story

- Migrations run before schema model changes generate Prisma types
- Types/models before services
- Services before controllers/routes
- Backend routes before frontend hooks
- Hooks before UI components

### Parallel Opportunities

- US8, US9, US10, US11, US12 can all start in parallel (no cross-story blocking)
- Within US12: pagination backend (T033–T035) is independent from stats backend (T038–T040)
- All [P]-marked tasks within a story run concurrently (different files)

---

## Parallel Execution Examples

### US8 — GCS: Can parallelize after foundation tasks

```bash
# After T001 (env config) and T002–T005 (adapter methods) are done:
Task: T007 — GCS fields in StorageConfigForm.tsx
Task: T008 — GCS seed keys in settings seeder
```

### US10 — Folder Move: Backend and frontend in parallel

```bash
# After T013–T018 (backend) are done:
Task: T019 — useMoveFolder hook
Task: T020 — FolderTree context menu
Task: T021 — FolderMoveModal component
```

### US12 — Pagination + Stats: Two independent workstreams

```bash
# Workstream A (Pagination): T033 → T034 → T035 → T036 → T037
# Workstream B (Stats):      T038 [P] + T039 [P] + T040 [P] → T041 [P] + T042 [P]
# Both can run simultaneously
```

---

## Implementation Strategy

### MVP First (US8 + US9 — highest impact, P1 priority)

1. Complete Phase 3 (US8): GCS adapter → enables Google Cloud Storage deployments
2. Complete Phase 4 (US9): Presigned URL wiring → fixes broken previews for private S3/GCS
3. **STOP and VALIDATE**: Test provider switching end-to-end with GCS and private S3
4. Deploy/demo if ready

### Incremental Delivery

1. US8 + US9 → P1 gaps resolved → Deploy
2. US10 (Folder Move) → Improves folder management UX → Deploy
3. US11 (Thumbnails) → Improves grid performance for large image libraries → Deploy
4. US12 (Pagination + Stats) → Handles large libraries + admin visibility → Deploy
5. US13 + US14 → Advanced features (quotas + sharing) → Deploy
6. US15 (Presigned Upload) → Cloud upload performance → Deploy

---

## Phase X: US15 — Presigned Upload for Cloud Providers (Priority: P1 / HIGH)

**Goal**: When using S3, MinIO, or GCS, the client uploads files **directly** to the storage provider
instead of routing through the backend server. This eliminates the double-bandwidth problem
(client→backend→S3) and prevents large video files from exhausting backend memory.
Local provider continues to use the existing multipart upload path.

**IMPORTANT DISTINCTION** (see `research.md` Decision 6):
- `GET /files/:id/url` = read presigned URL (already implemented, for viewing private files)
- `POST /presign-upload` = **upload** presigned URL (PUT to S3/GCS), implemented in this US

**Architecture** (see `plan.md` Phase E.2 for full detail):
```
local:           POST /upload (multipart → backend → disk)
s3/minio/gcs:    POST /presign-upload → client PUT → POST /confirm-upload
```

**Independent Test**: Switch to MinIO. Upload a 50MB video. Verify:
1. `/upload-config` returns `{method: 'presigned'}`
2. `/presign-upload` returns a PUT URL pointing to MinIO
3. The PUT goes directly to MinIO (visible in MinIO console), not through backend
4. `/confirm-upload` creates the DB record and returns FileMeta
5. File is visible in MediaLibrary

### Implementation for US15 — Backend

- [X] T075 [US15] Add `PresignedUploadResult` type and optional `generatePresignedUploadUrl?` method to `FileStorage` interface in `backend/src/modules/storage/storage.types.ts`
- [X] T076 [US15] Implement `generatePresignedUploadUrl` in `S3FileStorageAdapter` (uses `PutObjectCommand + getSignedUrl`) in `backend/src/modules/storage/adapters/s3.adapter.ts`
- [X] T077 [P] [US15] Implement `generatePresignedUploadUrl` in `GcsFileStorageAdapter` (uses `file.getSignedUrl({action: 'write'})`) in `backend/src/modules/storage/adapters/gcs.adapter.ts`
- [X] T078 [P] [US15] Add `getActiveProvider()` helper to `backend/src/modules/storage/storage.factory.ts`
- [X] T079 [US15] Add `getUploadConfig()`, `initiatePresignedUpload()`, `confirmPresignedUpload()` to `backend/src/modules/storage/storage.service.ts`
- [X] T080 [P] [US15] Add `getUploadConfig`, `initiatePresignedUpload`, `confirmPresignedUpload` controller methods to `backend/src/modules/storage/storage.controller.ts`
- [X] T081 [US15] Add routes `GET /upload-config`, `POST /presign-upload`, `POST /confirm-upload` (BEFORE `/:id` parameterized routes) to `backend/src/modules/storage/storage.routes.ts`

### Implementation for US15 — Frontend

- [X] T082 [P] [US15] Add `useUploadConfig()` hook to `frontend/src/entities/file/file.api.ts` — queries `/upload-config`, staleTime 60s
- [X] T083 [US15] Update `FileUploader.tsx` to query upload config on mount and branch into `uploadSingleMultipart` (local) or `uploadSinglePresigned` (cloud 3-step) in `frontend/src/features/media-library/FileUploader.tsx`

**Checkpoint**: US15 complete — cloud uploads bypass backend; local uploads unchanged.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks in the same phase
- [US8–US14] label maps to the upgrade user story phase, not spec.md US1–US7 (all done)
- US1–US7 are already implemented and do not need re-implementation
- Run `bash scripts/scaffold/migration.sh <name>` from repo root to create migration stubs
- After any schema change, run `cd backend && npx prisma generate` to regenerate client
- Verify TypeScript with `cd frontend && npx tsc --noEmit` and `cd backend && npx tsc --noEmit` after each story
