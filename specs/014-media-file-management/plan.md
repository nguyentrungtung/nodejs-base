# Implementation Plan: Media & File Management (Modular Storage)

**Branch**: `014-media-file-management` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/014-media-file-management/spec.md`

**Note**: This is an **as-built plan** — the module is already implemented. This document captures architecture decisions, design patterns, constitution compliance, and a prioritised roadmap for future enhancements.

---

## Summary

The `storage` module provides a fully-functional multi-provider media library with virtual folder hierarchy, RBAC-gated file operations, and a React-based admin UI. It uses the **Adapter pattern** to abstract physical storage behind a 3-method `FileStorage` interface, enabling runtime provider switching (local → S3/MinIO → GCS) without changing business logic. Folders are **logical-only** in the database — physical storage is flat (UUID subdirectory), matching the industry pattern used by S3, Strapi, and Laravel Flysystem.

Current capabilities: upload, browse (grid/list), search, category filter, folder CRUD, file rename/move/delete, multi-provider switching via admin UI, provider-aware deletion, media picker dialog for cross-module reuse.

Known gaps for future work (prioritised in research.md): GCS implementation, AWS S3 signed URLs, bulk operations, video/audio support, folder move, image optimisation, storage quotas, public share links.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 20 LTS

**Primary Dependencies (Backend)**:
- `multer` — multipart file parsing, memory storage strategy
- `@aws-sdk/client-s3` — S3 and MinIO adapter
- `@google-cloud/storage` — GCS stub (not yet implemented)
- `fs/promises` — local disk adapter
- `prisma` — ORM for `tbl_files`, `tbl_folders`

**Primary Dependencies (Frontend)**:
- `react-i18next` — all strings translated
- `@tanstack/react-query` — file and folder queries with cache invalidation
- `axios` — upload with `onUploadProgress` callback
- `shadcn/ui` + Tailwind — UI components

**Storage Backends**:
- Local: `<UPLOAD_DIR>/<uuid>/<sanitized_name>`
- S3/MinIO: `uploads/<timestamp>-<sanitized_name>` object key
- GCS: stub only

**Configuration**:
- `STORAGE_PROVIDER` env (local / s3 / minio / gcs)
- `UPLOAD_DIR`, `MAX_FILE_SIZE_MB`, `BASE_URL`, `FOLDER_MAX_DEPTH` env
- `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` env
- Runtime override via `storage.*` settings in `tbl_settings` (Redis-cached, invalidated via Redis config-version key)

**Testing**: Jest + Supertest (backend), Vitest + RTL (frontend)

**Target Platform**: Linux server (Docker Compose)

**Performance Goals**:
- Upload response: < 3s for ≤10 MB file on standard server connection
- File list API: p95 < 200ms (indexed PostgreSQL reads)
- Provider switch takes effect: next request after admin saves setting (Redis config-version invalidation — no TTL delay)

**Constraints**:
- Max file size: 10 MB (configurable, validated both client and server)
- Max folder depth: 5 (configurable via `FOLDER_MAX_DEPTH`)
- Allowed MIME types: hardcoded list — images, PDF, Office docs, text/csv
- Folder names must be unique per parent
- Physical storage path never reflects virtual folder hierarchy

**Scale/Scope**:
- 5 permissions: `storage.list`, `storage.upload`, `storage.view`, `storage.manage`, (implied `storage.settings` for admin)
- 3 providers: local (implemented), s3/minio (implemented), gcs (stub)
- Unlimited virtual folders; files organised logically

---

## Constitution Check

*GATE: Existing implementation reviewed against constitution principles.*

| Principle | Status | Notes |
|-----------|--------|-------|
| **P2 — Modular Monolith** | ✅ PASS | `src/modules/storage/` is self-contained. Folder sub-module nested within. No leaking into other modules. |
| **P3 — Layered Architecture** | ✅ PASS | Controller → Service → Repository per both `storage` and `folder` sub-modules |
| **P6 — Singleton Pattern** | ✅ PASS | Storage adapter instance cached in process memory; Redis key `storage:config-version` governs when to rebuild (P34-compliant, no module-level TTL) |
| **P7 — Cross-Module Comms** | ✅ PASS | `storage/index.ts` exports only what's needed. `MediaPickerDialog` calls REST API, not internal service directly. |
| **P9 — DB Standards** | ✅ PASS | `tbl_files`, `tbl_folders` have `id`, `created_at`, `updated_at`. Columns are `snake_case`. |
| **P10 — Migration** | ✅ PASS | Tables created via Prisma migrations |
| **P12 — REST API** | ✅ PASS | Routes under `/api/v1/files` and `/api/v1/folders` with kebab-case paths |
| **P16.1 — i18n** | ✅ PASS | All frontend strings use `t('ui.media.*')` keys |
| **P17 — Testing** | ⚠️ GAP | Integration tests for storage routes exist but coverage of adapters and edge cases is incomplete |
| **P18 — RBAC** | ✅ PASS | All routes guarded by `requirePermission('storage.*')` |
| **P18 — Security** | ✅ PASS | MIME type validation server-side; filename sanitised before disk write; no path traversal possible (UUID subdir) |
| **P23 — No Scanning** | ✅ PASS | Does not scan node_modules or build dirs |
| **P30 — Config Strategy** | ✅ PASS | Provider credentials in env; runtime override via tbl_settings + Redis |

**Violations**: None. One gap (P17 testing) flagged for future work.

---

## Project Structure

### Documentation (this feature)

```text
specs/014-media-file-management/
├── plan.md              ← This file
├── research.md          ← Phase 0: design decisions, industry comparisons, upgrade recommendations
├── data-model.md        ← Phase 1: entity definitions, relationships, constraints
├── quickstart.md        ← Phase 1: verification scenarios A–G
├── contracts/
│   └── openapi-storage.yaml   ← Phase 1: REST API contract
└── tasks.md             ← Phase 2 output (/speckit-tasks command)
```

### Source Code Layout (Existing)

```text
backend/
├── src/
│   ├── common/
│   │   ├── storage/
│   │   │   └── temp-file.ts         ← Temp file utility
│   │   └── utils/
│   │       └── file.util.ts         ← File helper utilities
│   └── modules/
│       └── storage/
│           ├── storage.controller.ts    ← HTTP layer (upload, list, get, update, delete)
│           ├── storage.service.ts       ← Business logic + MIME/size validation
│           ├── storage.repository.ts    ← Prisma CRUD for tbl_files
│           ├── storage.factory.ts       ← Provider factory (reads settings → builds adapter, invalidated via Redis config-version)
│           ├── storage.routes.ts        ← Express router with multer + requirePermission
│           ├── storage.types.ts         ← FileStorage interface, UploadMeta, StoredFile, FileMeta
│           ├── index.ts                 ← Barrel export
│           └── adapters/
│               ├── local.adapter.ts     ← Local disk (uuid subdir, recursive mkdir)
│               ├── s3.adapter.ts        ← AWS S3 + MinIO (custom endpoint = path-style)
│               └── gcs.adapter.ts       ← GCS stub (throws on all operations)
│           └── folder/
│               ├── folder.controller.ts ← HTTP layer
│               ├── folder.service.ts    ← Create/rename/delete + depth enforcement
│               ├── folder.repository.ts ← Prisma CRUD, BFS cascade delete, ancestor walk
│               ├── folder.routes.ts     ← Express router
│               ├── folder.schema.ts     ← Zod validation
│               └── folder.types.ts      ← FolderNode, FolderAncestor, DTOs

frontend/
├── src/
│   ├── entities/
│   │   ├── file/
│   │   │   ├── file.api.ts           ← useFiles, useFileMeta hooks (React Query)
│   │   │   └── file.types.ts         ← FileMeta, FileCategory types
│   │   └── folder/
│   │       ├── folder.api.ts          ← useFolders, useFolderAncestors hooks
│   │       └── folder.types.ts        ← FolderNode type
│   ├── features/
│   │   └── media-library/
│   │       ├── FileCard.tsx           ← File card with thumbnail + context menu
│   │       ├── FileMoveModal.tsx      ← Move file to folder dialog
│   │       ├── FilePreviewModal.tsx   ← Preview (image/PDF viewer)
│   │       ├── FileRenameInline.tsx   ← Click-to-rename
│   │       ├── FileUploader.tsx       ← Drag-drop + progress bar, parallel uploads
│   │       ├── FolderCreateModal.tsx  ← Create folder dialog
│   │       ├── FolderTree.tsx         ← Collapsible sidebar folder tree
│   │       ├── MediaFilters.tsx       ← Search + category + view mode toggle
│   │       ├── MediaGrid.tsx          ← File card grid layout
│   │       └── MediaList.tsx          ← File table list layout
│   ├── pages/
│   │   └── MediaLibraryPage.tsx       ← Main page: sidebar + breadcrumb + content
│   ├── shared/
│   │   └── ui/
│   │       └── MediaPickerDialog.tsx  ← File picker for cross-module reuse
│   └── features/settings/
│       ├── StorageConfigForm.tsx      ← Admin storage provider config UI
│       └── LogoUpload.tsx             ← Logo upload in settings
```

---

## Implementation Phases (As-Built + Future)

### Existing — Phase A: Storage Adapter Foundation

**Status**: Implemented ✅

#### A.1 — FileStorage Interface

```ts
export interface FileStorage {
  upload(buffer: Buffer, meta: UploadMeta): Promise<StoredFile>;
  delete(storagePath: string): Promise<void>;
  getUrl(storagePath: string): string;
}
```

Minimal 3-method interface makes adding new adapters trivial. Any S3-compatible provider (Cloudflare R2, DigitalOcean Spaces, Backblaze B2) can be integrated in < 1 hour by implementing this interface.

#### A.2 — Provider Factory (Dynamic + Cached)

```ts
// Reads provider from settings (DB→Redis) → builds adapter; process-cached, rebuilt when Redis storage:config-version changes
export async function getStorageAdapter(): Promise<FileStorage>

// Targets file's OWN provider, not current setting — prevents deletion cross-provider mismatch
export async function getStorageAdapterForProvider(provider: string): Promise<FileStorage>
```

The `getStorageAdapterForProvider` function is a key safety mechanism: even if admin switches the provider, deletion always targets the original provider that stored the file.

---

### Existing — Phase B: File CRUD

**Status**: Implemented ✅

#### B.1 — Upload Flow

1. Multer parses multipart/form-data → buffer in memory
2. Service validates MIME type against allowlist
3. Service validates size against `MAX_FILE_SIZE_MB`
4. Factory returns active adapter
5. Adapter stores file → returns `{storagePath, publicUrl, provider}`
6. Repository creates `tbl_files` record with provider stamped
7. Response: 201 with `FileMeta`

**Local adapter path**: `uploads/<uuid>/<sanitized_name>` — UUID prevents path enumeration, sanitization prevents special characters.

**S3/MinIO adapter path**: `uploads/<timestamp>-<sanitized_name>` object key.

#### B.2 — List + Filter

- By `folderId` (null = root files, undefined = all)
- Search: `ILIKE '%query%'` on `original_name`
- Category: `image/` prefix match (image) or non-image filter (document)
- Pagination: page + size

#### B.3 — Update (Rename + Move)

`PATCH /api/v1/files/:id` accepts `originalName` and/or `folderId`. Physical path unchanged.

#### B.4 — Delete

Provider-aware: looks up file's `provider` field → calls `getStorageAdapterForProvider(provider)` → deletes physical file → soft-deletes DB record.

---

### Existing — Phase C: Virtual Folder System

**Status**: Implemented ✅

#### C.1 — Folder Tree Structure

Self-referential `tbl_folders` table. Depth computed by walking parent chain (not stored). Max depth enforced at create time.

#### C.2 — Cascade Delete (BFS)

```
deleteFolder(id) → BFS collect all descendant IDs
                 → move all files to root (folderId = null)
                 → soft-delete all folder records
```

Files are never deleted when a folder is deleted — they float to root.

#### C.3 — Ancestor Chain (Breadcrumb)

Walk parent pointers iteratively, collect ancestors, reverse for display.

---

### Future — Phase D: GCS Adapter Implementation (Priority: HIGH)

**Status**: Stub only ❌

Implement `GcsFileStorageAdapter` using `@google-cloud/storage`:
- `upload`: `bucket.file(key).save(buffer, {metadata: {contentType}})`
- `delete`: `bucket.file(storagePath).delete()`
- `getUrl`: signed URL via `bucket.file(storagePath).getSignedUrl({action: 'read', expires: ...})` or public URL if bucket is public

---

### Existing — Phase E: Presigned URLs (Read + Upload)

**CRITICAL DISTINCTION**: There are **two completely different presigned URL types** in this system:

#### E.1 — Read Presigned URL (GET) ✅ Implemented

For **viewing/downloading** private files from S3/GCS without a public URL.

`generatePresignedUrl(storagePath, expiresInSeconds)` in `FileStorage` interface:
- S3/MinIO adapter: `GetObjectCommand` via `@aws-sdk/s3-request-presigner`
- GCS adapter: `file.getSignedUrl({action: 'read', expires: ...})`
- Local adapter: returns direct `BASE_URL` path (already public)

API: `GET /api/v1/files/:id/url?ttl=3600` → `{url: string, expiresAt: ISO}` — gated by `storage.view`.

#### E.2 — Upload Presigned URL (PUT) ✅ Implemented

For **direct client-to-S3/GCS upload** — bypasses the backend server entirely. Only for cloud providers (s3, minio, gcs). Local provider always uses multipart upload (see E.3).

`generatePresignedUploadUrl?(originalName, mimeType, sizeBytes, ttl)` — optional method on `FileStorage`:
- S3/MinIO adapter: `PutObjectCommand` via `@aws-sdk/s3-request-presigner` → returns `{uploadUrl, key, publicUrl, provider}`
- GCS adapter: `file.getSignedUrl({action: 'write', contentType, expires: ...})`
- Local adapter: **not implemented** — method undefined, service throws 422

3-step upload flow for cloud providers:
1. `GET /api/v1/files/upload-config` → `{method: 'presigned'|'multipart', provider: string}` — frontend uses this to choose path
2. `POST /api/v1/files/presign-upload` with `{originalName, mimeType, sizeBytes, folderId?}` → `{uploadUrl, key, publicUrl, provider, expiresAt}` — backend validates MIME/quota, generates PUT URL
3. Client `PUT {uploadUrl}` directly to S3/GCS (no auth header, URL is pre-signed)
4. `POST /api/v1/files/confirm-upload` with `{key, originalName, mimeType, sizeBytes, provider, publicUrl?, folderId?}` → `201 FileMeta` — backend creates DB record, emits `storage.used` event

**Note**: Thumbnail generation is skipped for presigned uploads (no buffer in backend). Add background job for cloud thumbnail generation if needed.

#### E.3 — Multipart Upload (Local only)

`POST /api/v1/files/upload` (multipart/form-data) — routes file buffer through backend. Only used when provider = `local`. Still works for all providers as a fallback but is inefficient for S3/MinIO (double bandwidth: client → backend → S3).

#### E.4 — Share Link (public token)

Separate from presigned URLs. `tbl_file_share_links` stores 64-char hex tokens. `GET /share/:token` resolves to `publicUrl` or generates a read presigned URL internally, then 302-redirects. TTL configurable via `SHARE_LINK_EXPIRY_DAYS` env (default 7 days).

**TTL configuration** (both in env):
- `SHARE_LINK_EXPIRY_DAYS=7` — share link token lifetime
- `STORAGE_PRESIGNED_URL_TTL=3600` — GET read presigned URL TTL; also used for PUT upload TTL

---

### Existing — Phase F: Bulk Operations

**Status**: Implemented ✅

- `POST /api/v1/files/bulk-delete` with `{ids: string[]}` body — parallel provider deletions, batch DB soft-delete
- `POST /api/v1/files/bulk-move` with `{ids: string[], folderId: string | null}` — batch folder_id update
- Frontend: checkbox multi-select on FileCard, bulk action toolbar in MediaLibraryPage, BulkMoveModal folder picker

Permission: `storage.manage` required for both endpoints.

---

### Future — Phase G: Folder Move (Priority: MEDIUM)

**Status**: Not implemented ❌

Move folder to new parent:
1. Validate target parent exists and is not a descendant of folder being moved (cycle detection)
2. Recalculate depth of entire subtree — must not exceed `FOLDER_MAX_DEPTH`
3. Update `parent_id` on the moved folder

---

### Existing — Phase H: Video/Audio Support

**Status**: Implemented ✅

Added to `ALLOWED_MIME_TYPES` in `storage.service.ts`:
- Video: `video/mp4`, `video/webm`, `video/ogg`, `video/quicktime`
- Audio: `audio/mpeg`, `audio/ogg`, `audio/wav`, `audio/webm`

Per-MIME-type size limit: videos use a higher limit (configurable). Frontend `FilePreviewModal.tsx` renders `<video>` element for video MIME types and `<audio>` element for audio MIME types. Category filter `document` updated to exclude both video and audio (implementation at `storage.service.ts` line ~110).

---

### Future — Phase I: Image Optimisation on Upload (Priority: LOW-MEDIUM)

**Status**: Not implemented ❌

On upload of `image/*` MIME type:
- Resize to max dimension (e.g., 2048px) if larger
- Convert to WebP for storage (keep original MIME in DB but store WebP)
- Generate thumbnail (e.g., 300x300 crop) stored alongside original
- Library: `sharp` (already commonly used in Node.js stacks)

---

### Future — Phase J: Storage Quotas (Priority: LOW)

**Status**: Not implemented ❌

- Add `storage_used_bytes` to `tbl_users` or a separate `tbl_storage_quotas` table
- Increment on upload, decrement on delete
- Enforce per-user limit (configurable in admin)
- Dashboard: quota usage bar

---

### Future — Phase K: Public Share Links (Priority: LOW)

**Status**: Not implemented ❌

- New table `tbl_file_share_links`: `{id, file_id, token, expires_at, created_by}`
- Public endpoint: `GET /share/:token` → redirect to presigned URL or serve file
- Admin can revoke links

---

## Design Decisions Reference

For full rationale see `research.md`.

### D1: Logical-Only Folders

**Decision**: Folder hierarchy stored only in DB. Physical storage uses flat UUID paths.

**Rationale**: S3 has no real folders (prefixes only). Physical folders would create filesystem-to-DB sync complexity. UUID paths prevent enumeration attacks. This is the same pattern used by AWS S3, Strapi, Contentful, WordPress Media Library, and Laravel Flysystem.

**Implication**: Adding an S3/GCS provider never requires restructuring physical paths. The virtual folder system works identically across all providers.

### D2: Adapter Pattern with Interface

**Decision**: `FileStorage` interface with 3 methods; factory returns correct adapter at runtime.

**Rationale**: Enables provider switching without touching business logic. New provider = new adapter class + 1 factory condition.

**Implication**: Adding Cloudflare R2, Azure Blob, Backblaze B2, or any S3-compatible service takes < 1 hour.

### D3: Provider-Stamped Deletion

**Decision**: Each file records `provider` at upload time. Deletion uses `getStorageAdapterForProvider(file.provider)`.

**Rationale**: Admin may switch providers after files are uploaded. Deletion must target the original storage backend, not the current active one.

### D4: Server-Side MIME Validation

**Decision**: MIME type validated from buffer before storage. Frontend pre-validates for UX only (not authoritative).

**Rationale**: Client-side validation can be bypassed. Server is the security gate.

### D5: Folder Cascade → Files Float to Root

**Decision**: Deleting a folder moves orphaned files to root, not deletes them.

**Rationale**: Prevents accidental data loss. Files are the primary assets; folders are just organisation metadata.

---

## Scaffold Commands (For Future Upgrades)

```bash
# GCS adapter — no scaffold needed, just implement gcs.adapter.ts

# Signed URLs (Phase E)
# 1. Add getSignedUrl method to FileStorage interface
# 2. Implement in each adapter
# 3. Add route GET /api/v1/files/:id/url

# Bulk operations (Phase F)
# Routes already in storage.routes.ts pattern, add new endpoints

# Image optimisation (Phase I)
cd backend && npm install sharp

# Share links (Phase K)
cd backend && bash ../scripts/scaffold/migration.sh add_file_share_links
cd backend && bash ../scripts/scaffold/seeder.sh 15_file_share_links
```
