# Quickstart & Verification Scenarios: Media & File Management

**Feature**: 014-media-file-management
**Date**: 2026-07-06

These scenarios verify the existing implementation is working correctly and serve as a testing checklist for future agents doing upgrades.

---

## Prerequisites

```bash
# Backend running with local storage
STORAGE_PROVIDER=local UPLOAD_DIR=./uploads npm run dev

# Admin user with storage permissions logged in
# Token: <JWT from POST /api/v1/auth/login>
```

---

## Scenario A — Upload + Browse (Happy Path)

**Goal**: Verify basic upload and listing works.

```bash
# Upload a JPEG image
curl -X POST http://localhost:3000/api/v1/files/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/test.jpg"

# Expected: 201 Created
# {
#   "success": true,
#   "data": {
#     "id": "<uuid>",
#     "originalName": "test.jpg",
#     "storagePath": "<uuid>/test.jpg",
#     "publicUrl": "http://localhost:3000/uploads/<uuid>/test.jpg",
#     "mimeType": "image/jpeg",
#     "sizeBytes": <number>,
#     "provider": "local",
#     "folderId": null,
#     ...
#   }
# }

# Verify file is listed
curl "http://localhost:3000/api/v1/files?page=1&size=20" \
  -H "Authorization: Bearer $TOKEN"

# Verify file is accessible via public URL
curl "http://localhost:3000/uploads/<uuid>/test.jpg"
```

---

## Scenario B — Upload Validation

**Goal**: Verify MIME type and size limits are enforced.

```bash
# Upload an EXE file → should be rejected
curl -X POST http://localhost:3000/api/v1/files/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/malware.exe"
# Expected: 422 Unprocessable + INVALID_MIME_TYPE

# Create a 12MB file (exceeds 10MB limit) and upload → should be rejected
dd if=/dev/zero bs=1M count=12 of=/tmp/bigfile.bin 2>/dev/null
curl -X POST http://localhost:3000/api/v1/files/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/bigfile.bin"
# Expected: 422 Unprocessable + FILE_TOO_LARGE (or 413 from multer limit)
```

---

## Scenario C — Folder Creation + File Upload to Folder

**Goal**: Verify virtual folder system works end-to-end.

```bash
# Create root-level folder
curl -X POST http://localhost:3000/api/v1/folders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Documents"}'
# Expected: 201 Created + folder ID

FOLDER_ID=<from response>

# Create subfolder
curl -X POST http://localhost:3000/api/v1/folders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"Contracts\", \"parentId\": \"$FOLDER_ID\"}"

SUBFOLDER_ID=<from response>

# Upload file to subfolder
curl -X POST http://localhost:3000/api/v1/files/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/contract.pdf" \
  -F "folderId=$SUBFOLDER_ID"

FILE_ID=<from response>

# Verify file appears in subfolder (not root)
curl "http://localhost:3000/api/v1/files?folderId=$SUBFOLDER_ID" \
  -H "Authorization: Bearer $TOKEN"
# Expected: contract.pdf in data array

curl "http://localhost:3000/api/v1/files?folderId=null" \
  -H "Authorization: Bearer $TOKEN"
# Expected: contract.pdf NOT in root listing

# Verify breadcrumb
curl "http://localhost:3000/api/v1/folders/$SUBFOLDER_ID/ancestors" \
  -H "Authorization: Bearer $TOKEN"
# Expected: [{id: <ROOT_ID>, name: "Documents"}, {id: <SUBFOLDER_ID>, name: "Contracts"}]
```

---

## Scenario D — Folder Depth Enforcement

**Goal**: Verify max depth limit is enforced.

```bash
# Create 5 levels of nesting (FOLDER_MAX_DEPTH=5)
# Level 1-5: should succeed
# Level 6: should fail

# ... create L1 → L2 → L3 → L4 → L5 (parent chain)
# Then try to create L6:
curl -X POST http://localhost:3000/api/v1/folders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"TooDeep\", \"parentId\": \"$L5_ID\"}"
# Expected: 400 Bad Request + FOLDER_DEPTH_EXCEEDED
```

---

## Scenario E — Folder Delete → Files Float to Root

**Goal**: Verify cascade delete moves files to root instead of deleting them.

```bash
# Create folder with a file inside
FOLDER_ID=<create folder>
FILE_ID=<upload file to folder>

# Delete the folder
curl -X DELETE "http://localhost:3000/api/v1/folders/$FOLDER_ID" \
  -H "Authorization: Bearer $TOKEN"
# Expected: 204 No Content

# Verify file still exists at root
curl "http://localhost:3000/api/v1/files/$FILE_ID" \
  -H "Authorization: Bearer $TOKEN"
# Expected: 200 + file with folderId: null

curl "http://localhost:3000/api/v1/files?folderId=null" \
  -H "Authorization: Bearer $TOKEN"
# Expected: file appears in root listing
```

---

## Scenario F — Rename and Move File

**Goal**: Verify metadata updates work without changing physical path.

```bash
FILE_ID=<from scenario A>

# Rename
curl -X PATCH "http://localhost:3000/api/v1/files/$FILE_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"originalName": "my-renamed-photo.jpg"}'
# Expected: 200 + updated originalName
# Physical file at storage_path unchanged

# Move to folder
curl -X PATCH "http://localhost:3000/api/v1/files/$FILE_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"folderId\": \"$FOLDER_ID\"}"
# Expected: 200 + updated folderId
```

---

## Scenario G — Delete File (Provider-Aware)

**Goal**: Verify file is removed from physical storage and soft-deleted in DB.

```bash
FILE_ID=<from scenario A>
STORAGE_PATH=<from file metadata>

# Delete
curl -X DELETE "http://localhost:3000/api/v1/files/$FILE_ID" \
  -H "Authorization: Bearer $TOKEN"
# Expected: 204 No Content

# Verify not in list
curl "http://localhost:3000/api/v1/files" \
  -H "Authorization: Bearer $TOKEN"
# Expected: file ID no longer in results

# Verify physical file removed (local provider)
ls ./uploads/$STORAGE_PATH
# Expected: No such file
```

---

## Scenario H — Provider Switch (Local → MinIO)

**Goal**: Verify runtime provider switching works correctly.

```bash
# 1. Upload file with local storage → note storage_path
FILE_LOCAL_ID=<upload>

# 2. Switch provider to MinIO via admin settings UI or direct API:
curl -X PATCH http://localhost:3000/api/v1/admin/settings/storage.provider \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"value": "minio"}'

# 3. Wait 60 seconds (or call invalidateStorageAdapterCache via test endpoint)

# 4. Upload new file → should land in MinIO
FILE_MINIO_ID=<upload> → provider = "minio"

# 5. Delete local file → should delete from LOCAL disk (not MinIO)
curl -X DELETE "http://localhost:3000/api/v1/files/$FILE_LOCAL_ID" ...
# Physical: ./uploads/<uuid>/<file> removed ✅
# MinIO bucket: unchanged ✅

# 6. Delete MinIO file → should delete from MinIO bucket (not local disk)
curl -X DELETE "http://localhost:3000/api/v1/files/$FILE_MINIO_ID" ...
# MinIO bucket: object removed ✅
# Local disk: unchanged ✅
```

---

## Scenario I — Permission Enforcement

**Goal**: Verify RBAC gates are active.

```bash
# User without storage.upload permission tries to upload
# Expected: 403 Forbidden

# User without storage.manage permission tries to delete
# Expected: 403 Forbidden

# User without storage.list permission tries to list files
# Expected: 403 Forbidden
```
