# Research: Media & File Management

**Feature**: 014-media-file-management
**Date**: 2026-07-06
**Status**: As-Built Analysis + Future Enhancement Recommendations

---

## Decision 1: Virtual Folder vs Physical Folder Hierarchy

**Decision**: Folders are logical-only in the database. Physical storage uses flat UUID subdirectory paths, not folder names.

**Rationale**: 
- AWS S3 does not have real folders — objects use key prefixes (e.g., `media/documents/file.pdf` is still a flat object). The "folder" is purely UI convention.
- Filesystem path-length limits (255 chars on most Linux filesystems) would constrain nested folder names.
- UUID paths prevent directory enumeration attacks (`/uploads/documents/contracts/` is guessable; `/uploads/a3f7b2c1-.../<file>` is not).
- Provider-agnostic: switching from local to S3 does not require restructuring paths.
- This pattern is used by: AWS S3 itself, Laravel Flysystem, Strapi Media Library, Contentful Assets, WordPress Media Library, Cloudinary.

**Alternatives considered**:
- Physical folder mirroring: rejected — sync complexity, provider incompatibility, path-length risk
- Content-addressed storage (hash as filename): rejected — harder to reason about, complicates rename without re-hash

**Community consensus**: Virtual/logical folders with flat physical storage is the dominant pattern for production file management systems. No major CMS uses physical folder mirroring.

---

## Decision 2: FileStorage Adapter Pattern

**Decision**: `FileStorage` interface with `upload`, `delete`, `getUrl`. Factory returns implementation based on runtime config.

**Rationale**:
- Open/Closed Principle: adding a provider does not modify existing code
- Runtime switching: admin can change provider without redeployment
- Test isolation: tests inject a mock adapter

**Alternatives considered**:
- Direct S3 SDK calls in service: rejected — locks business logic to one provider
- Strategy pattern with DI container: considered but overkill for 3 providers; factory with module-level cache is simpler

---

## Decision 3: Provider-Stamped File Records

**Decision**: Each `tbl_files` record stores the `provider` that was active at upload time. Deletion uses this recorded provider, not the current active one.

**Rationale**: 
- Admin may switch provider after files are uploaded. Example: migrated from local to S3 but forgot to migrate old files.
- Deletion must target the correct backend. Without provider stamping, deleting a local file after switching to S3 would try to delete from S3 (object not found) or worse — delete a different file.

---

## Decision 4: 60-Second Adapter Cache

**Decision**: Storage adapter instance is cached in memory for 60 seconds after building.

**Rationale**:
- Building the adapter reads DB settings + potentially Redis. Doing this per-request is wasteful.
- 60s delay on provider switch is acceptable — admin changes are rare, not time-critical.
- Cache is invalidated by calling `invalidateStorageAdapterCache()` (useful for tests).

---

## Decision 5: Folder Cascade Delete → Files Float to Root

**Decision**: Deleting a folder moves all files from that folder (and descendant folders) to root (`folderId = null`), then soft-deletes all folder records. Files are NOT deleted.

**Rationale**:
- Files are primary assets. Folders are organisation metadata.
- Accidental folder deletion should not destroy files — this is a data loss event.
- Users can re-organise after deletion.

**Industry note**: This is similar to how macOS handles folder deletion from Finder when files are still "in use" — it preserves the files.

---

## Feature Gap Analysis & Upgrade Recommendations

Based on analysis of the existing implementation compared to industry-standard media libraries (AWS S3 + CloudFront, Cloudinary, Strapi, Contentful, Uploadcare), the following gaps are identified and prioritised:

### Priority 1 (HIGH — Missing Core Functionality)

#### 1.1 — AWS S3 Signed URLs
**Gap**: When using AWS S3 without a custom endpoint (no MinIO), `publicUrl` is stored as `null`. Files have no accessible URL.
**Fix**: Add `generatePresignedUrl(storagePath, expiresInSeconds): Promise<string>` to `FileStorage` interface. S3 adapter uses `GetObjectCommand` + `getSignedUrl` from `@aws-sdk/s3-request-presigner`. New endpoint: `GET /api/v1/files/:id/url?ttl=3600`.
**Effort**: ~4 hours
**References**: AWS SDK v3 presigned URL documentation

#### 1.2 — GCS Adapter Full Implementation
**Gap**: GCS adapter is a stub that throws on any operation. Cannot use Google Cloud Storage.
**Fix**: Implement using `@google-cloud/storage`. Requires `GOOGLE_APPLICATION_CREDENTIALS` or Service Account JSON config. Upload via `bucket.file(key).save()`, signed URL via `file.getSignedUrl()`.
**Effort**: ~6 hours
**References**: Google Cloud Storage Node.js client library

#### 1.3 — Video & Audio MIME Types
**Gap**: Cannot upload mp4, webm, mp3, ogg. Common media types missing.
**Fix**: Add to `ALLOWED_MIME_TYPES` in `storage.service.ts`. Add per-category file size limits (images: 10MB, video: 100MB). Add `<video>` and `<audio>` preview in `FilePreviewModal.tsx`.
**Effort**: ~3 hours

### Priority 2 (MEDIUM — Quality of Life)

#### 2.1 — Bulk File Operations
**Gap**: No bulk delete or bulk move. Users must manage files one by one.
**Fix**: 
- `DELETE /api/v1/files` body `{ids: string[]}` — parallel provider deletions, batch DB soft-delete
- `PATCH /api/v1/files/bulk-move` body `{ids: string[], folderId: string | null}`
- Frontend: checkbox multi-select on FileCard, bulk action toolbar above MediaGrid
**Effort**: ~8 hours

#### 2.2 — Folder Move (Re-parent)
**Gap**: Folders can only be renamed, not moved to a different parent.
**Fix**: 
- `PATCH /api/v1/folders/:id/move` with `{targetParentId: string | null}`
- Service: (1) validate target exists, (2) cycle detection (target is not descendant of source), (3) depth recalculation for entire subtree
- Frontend: drag-and-drop in FolderTree or move dialog
**Effort**: ~6 hours

#### 2.3 — Image Thumbnail Generation
**Gap**: No thumbnail for large images in grid view. Full-size images loaded as thumbnails = performance issue.
**Fix**: On upload of `image/*`, use `sharp` to generate a 300x300 thumbnail stored alongside. Add `thumbnailPath` column to `tbl_files`. Frontend uses thumbnail URL in FileCard, full URL in FilePreviewModal.
**Effort**: ~5 hours + `npm install sharp`

#### 2.4 — Frontend Pagination
**Gap**: MediaLibraryPage loads up to 50 files with no load-more or pagination controls. Large libraries are truncated with a text note.
**Fix**: Add "Load More" button or infinite scroll using React Query's `useInfiniteQuery`. Add `nextCursor` to the list API response.
**Effort**: ~4 hours

#### 2.5 — Storage Usage Stats in Admin
**Gap**: No dashboard showing total storage used, file count, breakdown by provider.
**Fix**: Add `GET /api/v1/admin/storage/stats` returning `{totalFiles, totalBytes, byProvider: {...}, byMimeCategory: {...}}`. Add storage stats card to admin dashboard.
**Effort**: ~3 hours

### Priority 3 (LOW — Nice-to-Have)

#### 3.1 — Public Share Links
**Gap**: No way to share a file via a public link without giving the recipient an account.
**Fix**: `tbl_file_share_links` table. `POST /api/v1/files/:id/share` creates a time-limited token. `GET /share/:token` resolves file and redirects to presigned URL. Admin can revoke tokens.
**Effort**: ~8 hours

#### 3.2 — Per-User Storage Quotas
**Gap**: No limit on how much any single user can upload.
**Fix**: Add `storage_used_bytes` to `tbl_users`. Increment/decrement atomically on upload/delete. Admin sets global limit per role or per user. Reject uploads when quota exceeded.
**Effort**: ~6 hours

#### 3.3 — CDN URL Override
**Gap**: No way to prefix file URLs with a CDN domain (e.g., CloudFront).
**Fix**: Add `CDN_BASE_URL` config. Factory: if `CDN_BASE_URL` set, replace the base URL in `publicUrl` with CDN domain. Zero change to file records.
**Effort**: ~2 hours

#### 3.4 — File Tags / Labels
**Gap**: Only folder-based organisation. Cannot tag files with keywords.
**Fix**: `tbl_file_tags` many-to-many relation. `POST /api/v1/files/:id/tags`. Filter by tag in list API.
**Effort**: ~6 hours

#### 3.5 — Multi-Provider Migration Tool
**Gap**: No way to migrate existing files from local to S3 (or between providers).
**Fix**: CLI script or admin action: iterate `tbl_files` by old provider, download from old, upload to new, update `storage_path` + `public_url` + `provider` in DB, delete from old.
**Effort**: ~6 hours

#### 3.6 — Malware/Virus Scan on Upload
**Gap**: No content scanning. A user could upload a malicious file.
**Fix**: After successful storage, enqueue a background job (via BullMQ) to scan with ClamAV or cloud API (VirusTotal). On positive scan: mark file as quarantined, remove from public access, alert admin.
**Effort**: ~8 hours + ClamAV infrastructure

---

## Industry Comparison: How Major Platforms Handle This

| Feature | This System | Strapi | WordPress | Contentful | AWS S3 + UI |
|---------|-------------|--------|-----------|------------|-------------|
| Virtual folders | ✅ DB-only | ✅ DB-only | ✅ DB-only | ✅ DB-only | ⚠️ Prefix-only |
| Multiple providers | ✅ (local/S3/GCS) | ✅ (many) | ⚠️ (plugins) | ✅ (CDN) | — |
| Signed URLs | ❌ missing | ✅ | ❌ | ✅ | ✅ |
| Thumbnails | ❌ missing | ✅ | ✅ | ✅ | — |
| Bulk operations | ❌ missing | ✅ | ✅ | ✅ | ✅ |
| Video support | ❌ missing | ✅ | ✅ | ✅ | ✅ |
| Folder move | ❌ missing | ✅ | ❌ | ✅ | — |
| Storage quotas | ❌ missing | ⚠️ | ❌ | ✅ | ✅ |
| Tags/labels | ❌ missing | ✅ | ⚠️ | ✅ | — |
| Share links | ❌ missing | ✅ | ⚠️ | ❌ | ✅ |
| Virus scan | ❌ missing | ⚠️ | ⚠️ | ⚠️ | ✅ |

**Conclusion**: The current system covers the essential foundation well. Priority 1 gaps (signed URLs + GCS + video) should be addressed first as they are blocking for certain deployment configurations. Priority 2 bulk operations and thumbnails are the most impactful UX improvements.
