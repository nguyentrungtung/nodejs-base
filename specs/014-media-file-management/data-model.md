# Data Model: Media & File Management

**Feature**: 014-media-file-management
**Date**: 2026-07-06

---

## Entities (Existing)

### `tbl_files` — File Records

The primary entity. Each row represents one file that has been uploaded.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid() | Unique file identifier |
| `original_name` | VARCHAR | NOT NULL | Display name (user-visible, mutable via rename) |
| `storage_path` | VARCHAR | NOT NULL | Physical path relative to upload root OR object key. Opaque — do not parse for folder info. |
| `public_url` | VARCHAR | NULLABLE | Direct public URL if available. NULL for private S3 files (signed URL needed). |
| `mime_type` | VARCHAR | NOT NULL | e.g., `image/jpeg`. Validated server-side on upload. |
| `size_bytes` | INTEGER | NOT NULL, > 0 | File size in bytes |
| `provider` | VARCHAR | NOT NULL | `local` / `s3` / `minio` / `gcs`. Set at upload time. Used for targeted deletion. |
| `uploaded_by` | UUID | Logical Link → tbl_users.id (relationMode = 'prisma'), NOT NULL | Uploader identity |
| `folder_id` | UUID | Logical Link → tbl_folders.id (relationMode = 'prisma'), NULLABLE | Virtual folder assignment. NULL = root. |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft delete. Queries exclude rows where `deleted_at IS NOT NULL`. |
| `created_at` | TIMESTAMPTZ | NOT NULL, default now() | Upload timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, auto-update | Last metadata change |

**Indexes**: `uploaded_by`, `mime_type`, `folder_id`

**Invariants**:
- `storage_path` is set once at upload and never changes (rename updates `original_name` only)
- `provider` is set once at upload and never changes
- `folder_id` changes on move, set to NULL on parent folder deletion

---

### `tbl_folders` — Virtual Folder Tree

Self-referential tree structure. Depth is computed, not stored.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid() | Unique folder identifier |
| `name` | VARCHAR | NOT NULL | Display name. Unique within same parent. |
| `parent_id` | UUID | Logical Link → tbl_folders.id (self-ref, relationMode = 'prisma'), NULLABLE | Parent folder. NULL = root-level folder. |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft delete. |
| `created_at` | TIMESTAMPTZ | NOT NULL, default now() | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL, auto-update | Last update |

**Indexes**: `parent_id`, `deleted_at`

**Invariants**:
- `name` must be unique among non-deleted siblings (same `parent_id`)
- Depth is enforced at creation time; max depth = `FOLDER_MAX_DEPTH` (default: 5)
- Deleting a folder cascades: all descendants soft-deleted, all files moved to root (`folder_id = NULL`)
- Folder cannot reference itself or a descendant as its own parent (cycle prevention — currently enforced by depth check; explicit cycle detection needed for folder move feature)

---

## Relationships

```
tbl_users (1) ─────────────────── (N) tbl_files
               uploaded_by FK

tbl_folders (1) ────────────────── (N) tbl_files
                folder_id FK (nullable)

tbl_folders (1) ────────────────── (N) tbl_folders
                parent_id FK (self-referential, nullable)
```

---

## Validation Rules

### File Upload Validation

| Rule | Enforcement | Error |
|------|-------------|-------|
| MIME type in allowlist | Server-side in service (primary) + client-side (UX only) | `INVALID_MIME_TYPE` → 422 |
| Size ≤ MAX_FILE_SIZE_MB | Server-side in service + multer limit | `FILE_TOO_LARGE` → 422 |
| File field present | Multer parsing | 400 |

### Allowed MIME Types (current)

```
image/jpeg, image/png, image/gif, image/webp, image/svg+xml
application/pdf
application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document
application/vnd.ms-powerpoint, application/vnd.openxmlformats-officedocument.presentationml.presentation
text/plain, text/csv
```

*Future: add `video/mp4`, `video/webm`, `audio/mpeg`, `audio/ogg`*

### Folder Validation

| Rule | Enforcement | Error |
|------|-------------|-------|
| Name unique per parent | Repository check before create | `ConflictException` → 409 |
| Depth ≤ FOLDER_MAX_DEPTH | Service check at create | HTTP 400 + `FOLDER_DEPTH_EXCEEDED` |
| Parent exists | Service check | `NotFoundException` → 404 |

---

## Future Entity: `tbl_file_share_links` (Phase K)

For public share link feature (not yet implemented).

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | PK |
| `file_id` | UUID | Logical Link → tbl_files.id (relationMode = 'prisma') |
| `token` | VARCHAR(64) | Cryptographically random, unique |
| `expires_at` | TIMESTAMPTZ | Link expiry |
| `created_by` | UUID | Logical Link → tbl_users.id (relationMode = 'prisma') |
| `revoked_at` | TIMESTAMPTZ | NULLABLE — explicit revocation |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

---

## Future Column: `thumbnail_path` on `tbl_files` (Phase I)

For image thumbnail generation feature (not yet implemented).

| Column | Type | Description |
|--------|------|-------------|
| `thumbnail_path` | VARCHAR | NULLABLE. Storage path of generated thumbnail. Same provider as parent file. |
| `thumbnail_url` | VARCHAR | NULLABLE. Public URL of thumbnail. |

---

## Storage Path Format Reference

Understanding path format is important for debugging and migration:

### Local Provider
```
storage_path = "<uuid>/<sanitized_original_name>"
physical path = "<UPLOAD_DIR>/<uuid>/<sanitized_original_name>"
public_url    = "<BASE_URL>/uploads/<uuid>/<sanitized_original_name>"
```

### S3/MinIO Provider
```
storage_path = "uploads/<timestamp>-<sanitized_original_name>"
public_url   = "<endpoint>/<bucket>/uploads/<timestamp>-..." (MinIO with endpoint)
             = null (AWS S3 without endpoint — signed URL needed)
```

### GCS Provider (future)
```
storage_path = "<bucket-relative-key>"
public_url   = "https://storage.googleapis.com/<bucket>/<key>" (public bucket)
             = null (private bucket — signed URL needed)
```
