# Feature Specification: Media & File Management (Modular Storage)

**Feature Branch**: `014-media-file-management`

**Created**: 2026-07-06

**Status**: As-Built Documentation (current implementation) + Future Upgrade Roadmap

**Purpose**: This spec documents what is **already implemented** in the `storage` module so that future AI agents or developers can understand the design, answer questions about behaviour, and plan upgrades without reading all source code from scratch.

---

## Context & Design Philosophy

The media/storage subsystem follows an **adapter pattern** with **logical virtual folders**. Two key design decisions are baked in:

1. **Logical-only folders**: Folder hierarchy exists only in the database. Physical file storage uses a flat UUID-subdirectory layout (e.g., `uploads/<uuid>/<sanitized-name>`). The folder tree you see in the UI is a database view, not a filesystem view.

2. **Pluggable storage providers**: A `FileStorage` interface with three methods (`upload`, `delete`, `getUrl`) abstracts the physical storage backend. Switching providers is an admin config change — no code change required for supported providers.

These two decisions together make it trivial to add new cloud providers without rearchitecting the folder system.

---

## User Scenarios & Testing

### User Story 1 — Upload Files to a Folder (Priority: P1)

An authenticated user navigates to the Media Library, selects or creates a folder in the sidebar, and uploads one or more files via drag-and-drop or file picker. Upload progress is shown per file. Completed files appear immediately in the grid/list view.

**Why this priority**: Core use case — everything else depends on files existing in the system.

**Independent Test**: Upload 3 files to a nested subfolder and verify they appear only in that folder's view, not in root.

**Acceptance Scenarios**:

1. **Given** a logged-in user with `storage.upload` permission, **When** they drag a JPG file into the uploader, **Then** the file is stored and appears in the current folder's file list with correct name, size, and thumbnail.
2. **Given** the user uploads a file exceeding 10 MB, **When** the uploader validates before sending, **Then** an error is shown immediately without making a server request.
3. **Given** the user uploads a `.exe` file, **When** the server validates MIME type, **Then** a 422 error is returned and the file is rejected.
4. **Given** multiple files are selected, **When** upload starts, **Then** each file shows individual progress bar and status (uploading / done / error).
5. **Given** a file is uploaded to a subfolder, **When** the user navigates to the parent folder, **Then** the file does NOT appear in the parent's file list.

---

### User Story 2 — Browse & Search Files (Priority: P1)

A user navigates the folder tree using the left sidebar, browses files in grid or list view, and filters by name search or file category (image vs document).

**Why this priority**: Without browsing, uploaded files are inaccessible.

**Independent Test**: Upload files to two different folders and verify search returns only files matching the query, regardless of folder.

**Acceptance Scenarios**:

1. **Given** a user selects a folder, **When** the file list loads, **Then** only files directly in that folder are shown (not files in subfolders).
2. **Given** a user types in the search box, **When** results update, **Then** only files whose name contains the search text (case-insensitive) are shown.
3. **Given** a user selects the "Image" category filter, **When** the list updates, **Then** only image files (jpeg, png, gif, webp, svg) are shown.
4. **Given** the user switches to list view, **When** the view changes, **Then** files display in a table layout with name, size, date, and folder columns.
5. **Given** a user clicks a breadcrumb ancestor, **When** navigation occurs, **Then** the file list shows that ancestor folder's contents.

---

### User Story 3 — Manage Folders (Create, Rename, Delete) (Priority: P2)

An admin user creates a folder tree with up to the configured depth limit, renames folders, and deletes folders (with files safely moved to root).

**Why this priority**: Folders provide organizational context. Without folder management, the library becomes cluttered.

**Independent Test**: Create a 3-level nested folder tree, delete the middle folder, and verify files from that subtree reappear at root.

**Acceptance Scenarios**:

1. **Given** a user with `storage.manage` permission, **When** they create a subfolder with a unique name, **Then** it appears in the folder tree under the parent.
2. **Given** a user tries to create a folder with the same name as an existing sibling, **When** they submit, **Then** a conflict error is returned.
3. **Given** the folder depth limit (default: 5 levels) is reached, **When** a user tries to create a deeper subfolder, **Then** a 400 error is returned with a clear message.
4. **Given** a user deletes a folder that contains files, **When** deletion completes, **Then** all files from that folder (and its subfolders) are moved to the root level, not permanently deleted.
5. **Given** a user renames a folder, **When** rename completes, **Then** breadcrumbs and the sidebar tree reflect the new name.

---

### User Story 4 — Rename and Move Files (Priority: P2)

A user renames a file inline or moves it to a different folder using the move dialog.

**Why this priority**: Supports ongoing library organisation without re-uploading.

**Independent Test**: Upload a file, rename it, move it to a different folder, and verify it appears with the new name in the target folder.

**Acceptance Scenarios**:

1. **Given** a user clicks rename on a file, **When** they submit a new name, **Then** the file's display name is updated everywhere it is shown.
2. **Given** a user opens the move dialog, **When** they select a target folder and confirm, **Then** the file disappears from the current folder view and appears in the target folder.
3. **Given** a user moves a file to the root (no folder), **When** move completes, **Then** the file appears in the root file list.

---

### User Story 5 — Delete Files (Priority: P2)

A user permanently removes a file from the library. The file is soft-deleted in the database and removed from physical storage.

**Why this priority**: Storage hygiene — orphaned files consume space.

**Independent Test**: Upload a file, delete it, and verify it no longer appears in any file list and the physical storage path is removed.

**Acceptance Scenarios**:

1. **Given** a user with `storage.manage` permission deletes a file, **When** deletion completes, **Then** the file no longer appears in any folder view.
2. **Given** a file is stored on local disk, **When** it is deleted, **Then** the physical file is removed from the upload directory.
3. **Given** a file is stored on S3/MinIO, **When** it is deleted, **Then** the object is removed from the bucket using the provider that originally stored it (avoids cross-provider mismatch if provider was switched after upload).

---

### User Story 6 — Configure Storage Provider (Priority: P3)

A super admin changes the active storage provider (local, S3/MinIO, GCS) via the admin settings UI. New uploads go to the new provider while existing files remain accessible from their original provider.

**Why this priority**: Enables migration from local development to cloud storage in production.

**Independent Test**: Switch from local to MinIO, upload a file, verify it lands in MinIO bucket. Switch back — old local files still accessible, new MinIO file still accessible.

**Acceptance Scenarios**:

1. **Given** a super admin changes the storage provider to S3/MinIO and saves, **When** a new file is uploaded, **Then** the file is stored in the configured S3 bucket with `provider: 's3'` recorded.
2. **Given** the provider was changed after some local files were uploaded, **When** those older local files are deleted, **Then** they are removed from the local disk (not S3) because deletion targets the file's own recorded provider.
3. **Given** invalid S3 credentials are saved, **When** a user tries to upload, **Then** a meaningful error is shown (not a silent crash).

---

### User Story 7 — Use Media Picker in Other Modules (Priority: P3)

Other modules (e.g., user profile, settings) embed a media picker dialog that allows selecting an existing file from the library without uploading.

**Why this priority**: Reuse — prevents duplicate file storage across modules.

**Independent Test**: From the user profile page, open the media picker, select an existing image, and verify the selected file URL is applied to the avatar field.

**Acceptance Scenarios**:

1. **Given** the avatar upload section is open, **When** a user opens the media picker and selects an image, **Then** the selected file's URL is set as the avatar without re-uploading.
2. **Given** the media picker is open, **When** the user filters by category "image", **Then** only image files are shown.

---

## Functional Requirements

### File Upload

- **FR-001**: System accepts files matching the allowed MIME type list (see FR-004). Files with other MIME types are rejected with a 422 error and the error key `INVALID_MIME_TYPE`.
- **FR-002**: Files exceeding the configured size limit (default 10 MB, controlled via `MAX_FILE_SIZE_MB` env) are rejected before storage with error key `FILE_TOO_LARGE`.
- **FR-003**: Files are stored using the active provider adapter. The `provider` field recorded on the file record reflects the provider at time of upload.
- **FR-004**: Allowed MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`, `application/pdf`, Office documents (xlsx, xls, docx, doc, pptx, ppt), `text/plain`, `text/csv`.
- **FR-005**: Each upload is associated with the uploading user's ID (`uploaded_by`).
- **FR-006**: A file can be uploaded directly to a specific folder by providing `folderId`. If omitted, the file goes to the root level.
- **FR-007**: Multiple files can be uploaded concurrently (parallel upload per file, individual status tracking).
- **FR-008**: Physical storage path on local disk uses a UUID subdirectory per file: `<upload_dir>/<uuid>/<sanitized_name>`. Folder names are **not** reflected in the physical path.

### Virtual Folder System

- **FR-009**: Folders exist only in the database. Physical storage never reflects folder hierarchy.
- **FR-010**: Folder names must be unique within the same parent (no two siblings with the same name). Root-level folders also enforce uniqueness.
- **FR-011**: Nesting depth is enforced at creation time. Maximum depth is configurable via `FOLDER_MAX_DEPTH` env (default: 5). Attempting to exceed the limit returns a 400 error.
- **FR-012**: Deleting a folder is a cascade soft-delete: all descendant folders are soft-deleted, and all files in those folders are moved to root (not deleted).
- **FR-013**: Renaming a folder updates only the `name` column; folder ID and file associations are unchanged.
- **FR-014**: The ancestors (breadcrumb) chain is traversed via parent-pointer walking, not a stored path.
- **FR-015**: Folder move is supported via `PATCH /api/v1/folders/:id/move` with body `{targetParentId: string | null}`. The service enforces cycle detection (target must not be a descendant of the folder being moved) and recalculates the entire subtree depth, rejecting the move if it would exceed `FOLDER_MAX_DEPTH`. Moving a folder to `null` promotes it to root level.

### File Management

- **FR-016**: File rename updates `original_name` only; physical storage path is unchanged.
- **FR-017**: Moving a file updates `folder_id` only; physical storage path is unchanged.
- **FR-018**: File deletion is a two-step operation: (1) remove physical file from the correct provider using the file's own recorded `provider`, (2) soft-delete the DB record (`deleted_at`).
- **FR-019**: Soft-deleted files do not appear in any list or search query.

### Storage Provider Adapter

- **FR-020**: Three providers are supported: `local`, `s3` (covers MinIO), `gcs` (stub, not production-ready).
- **FR-021**: Active provider is determined at runtime by reading `storage.provider` from admin settings (DB, Redis-cached for 60 seconds). If no setting exists, falls back to `STORAGE_PROVIDER` env variable.
- **FR-022**: S3/MinIO adapter supports custom `endpoint` for self-hosted MinIO. When endpoint is set, files get a direct public URL. When no endpoint (AWS S3), `public_url` is null and signed-URL generation is not yet implemented.
- **FR-023**: GCS adapter is a stub that throws `Error('GCS adapter not implemented')` on any operation. It must be fully implemented before enabling in production.
- **FR-024**: Adding a new provider requires: (1) implementing the `FileStorage` interface (3 methods), (2) adding a condition in `storage.factory.ts`, and (3) adding admin UI config fields for the new provider's credentials.
- **FR-025**: Provider adapter instance is cached in memory for 60 seconds to avoid DB reads on every upload.

### File Listing & Filtering

- **FR-026**: Files can be listed by `folderId` (specific folder), `null` (root files only), or omitted (all files).
- **FR-027**: File name search is case-insensitive partial match.
- **FR-028**: Category filter `image` returns only files with `mimeType` starting with `image/`. Category filter `video` returns files with `mimeType` starting with `video/`. Category filter `audio` returns files with `mimeType` starting with `audio/`. Category filter `document` returns files whose MIME type does **not** start with `image/`, `video/`, or `audio/` (i.e., PDFs, Office docs, text/CSV).
- **FR-029**: Results are paginated. Default page size: 20.

### Permissions

- **FR-030**: `storage.list` — required to call GET /api/v1/files.
- **FR-031**: `storage.upload` — required to POST /api/v1/files/upload.
- **FR-032**: `storage.view` — required to GET /api/v1/files/:id.
- **FR-033**: `storage.manage` — required to PATCH or DELETE /api/v1/files/:id and all folder CRUD operations.

---

## Success Criteria

### Current System

- **SC-001**: Users can upload a file and have it browsable within 3 seconds on a standard connection.
- **SC-002**: The file type validation catches 100% of disallowed MIME types before physical storage occurs.
- **SC-003**: Deleting a folder with 100 nested files completes without any file loss — all files are accessible at root.
- **SC-004**: Switching storage provider in admin settings takes effect for new uploads within 60 seconds (cache TTL).
- **SC-005**: Files uploaded to a switched provider remain accessible via their original provider after a subsequent provider switch.

### Provider Extensibility

- **SC-006**: A developer can add a new storage provider (e.g., Cloudflare R2, Azure Blob) by implementing the 3-method `FileStorage` interface and adding one `if/else` condition in the factory — estimated under 1 hour of work for an S3-compatible service.
- **SC-007**: Adding a GCS-compatible provider does not require changes to the folder system, upload routes, or frontend components.

---

## Key Entities

### `File` (table: `tbl_files`)

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `original_name` | string | Display name (user-visible, mutable) |
| `storage_path` | string | Physical path relative to upload root OR object key (S3) |
| `public_url` | string? | Direct public URL if available; null for private S3 files |
| `mime_type` | string | e.g., `image/jpeg` |
| `size_bytes` | int | File size in bytes |
| `provider` | string | `local` / `s3` / `minio` / `gcs` — set at upload time, used for targeted deletion |
| `uploaded_by` | UUID | Foreign key to `tbl_users` |
| `folder_id` | UUID? | Foreign key to `tbl_folders`; null = root |
| `deleted_at` | datetime? | Soft delete timestamp |
| `created_at` | datetime | Upload timestamp |

### `Folder` (table: `tbl_folders`)

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `name` | string | Display name; unique within same parent |
| `parent_id` | UUID? | Self-reference; null = root folder |
| `deleted_at` | datetime? | Soft delete timestamp |
| `created_at` | datetime | Creation timestamp |

*Note: `depth` is computed at query time by walking the parent chain, not stored.*

---

## REST API Summary

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v1/files` | `storage.list` | List files (pagination, search, category, folderId) |
| POST | `/api/v1/files/upload` | `storage.upload` | Upload file (multipart/form-data) |
| GET | `/api/v1/files/:id` | `storage.view` | Get file metadata |
| PATCH | `/api/v1/files/:id` | `storage.manage` | Rename or move file |
| DELETE | `/api/v1/files/:id` | `storage.manage` | Delete file |
| GET | `/api/v1/folders` | `storage.list` | List folders by parentId |
| POST | `/api/v1/folders` | `storage.manage` | Create folder |
| PATCH | `/api/v1/folders/:id` | `storage.manage` | Rename folder |
| DELETE | `/api/v1/folders/:id` | `storage.manage` | Delete folder (cascade) |
| GET | `/api/v1/folders/:id/ancestors` | `storage.list` | Get breadcrumb chain |

---

## Adapter Pattern: How to Add a New Storage Provider

This answers the "adding S3-compatible providers" question directly.

**Step 1** — Implement the interface (3 methods):
```
class MyProviderAdapter implements FileStorage {
  upload(buffer, meta) → StoredFile
  delete(storagePath) → void
  getUrl(storagePath) → string
}
```

**Step 2** — Register in `storage.factory.ts` `buildAdapter()`:
```
if (provider === 'myprovider') return new MyProviderAdapter(config);
```

**Step 3** — Add the provider option to the admin settings UI `StorageConfigForm.tsx` and seed its config keys in the settings table.

**No changes needed to**: folder system, upload routes, file metadata, frontend components, permissions.

This is the **industry standard approach** used by Laravel (Flysystem), Strapi (providers), WordPress (stream wrappers), and Rails (ActiveStorage). The community widely considers logical folders + adapter storage to be the correct pattern for multi-provider file management.

---

## Known Gaps & Future Upgrade Areas

The following are **not implemented** in the current system and represent potential future enhancements:

| Gap | Impact | Notes |
|-----|--------|-------|
| **GCS adapter** is a stub | Cannot use Google Cloud Storage | Needs `@google-cloud/storage` implementation |
| **AWS S3 signed URLs** | Private S3 files have `public_url: null` and no URL generation | Need presigned URL generation for GET file |
| **Video / audio MIME types** | Cannot upload mp4, mp3, etc. | Add to allowed MIME list + preview player |
| **Bulk operations** | No bulk delete or bulk move | UI and API extension needed |
| **Folder move** | Folders can only be renamed, not re-parented | Requires cycle detection + depth recalculation |
| **Storage quotas** | No per-user or per-tenant storage limits | Add `used_bytes` tracking |
| **Public share links** | No time-limited public URL for private files | Need signed URL + expiry system |
| **CDN URL override** | No way to rewrite URLs to CDN domain | Add `CDN_BASE_URL` config option |
| **Image optimization** | No resize/compress on upload | Add sharp/ffmpeg processing step |
| **Frontend pagination** | Loads up to 50 files, no load-more control | Add cursor-based pagination or infinite scroll |
| **File tags / labels** | No tagging beyond folder hierarchy | Add `tbl_file_tags` relation |
| **Virus scanning** | No malware scan on upload | Integrate ClamAV or cloud API |
| **Multi-provider migration tool** | No utility to move files between providers | Needed for cloud migration |

---

## Assumptions

- The `provider` field on `tbl_files` is always the provider that was active when the file was uploaded. This is the source of truth for deletion — not the current active provider.
- Folders are logical-only. This is intentional. Physical filesystem folders do NOT mirror the DB folder tree (confirmed in `local.adapter.ts`: uses `uuid()` subdirectory, ignores folder names).
- The industry standard is to keep storage paths opaque to users and use a database-tracked virtual folder tree. This is how AWS S3 itself works (prefixes, not real folders), and how major CMSes (Strapi, Contentful, WordPress Media) work.
- Folder deletion moves files to root rather than deleting them, preventing accidental data loss.
- The 60-second provider cache is acceptable for admin settings changes (not instantaneous, but close enough).
- File size limit (10 MB default) is validated both on the frontend (before upload) and the backend (authoritative gate).
