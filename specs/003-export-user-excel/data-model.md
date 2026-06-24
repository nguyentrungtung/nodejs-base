# Data Model: Export User List to Excel

**Phase 1 output for `/speckit-plan`**
**Date**: 2026-06-23

---

## Core Shared Library — `src/common/export/`

### `ExportConfig<T>` Interface

The central abstraction — any export in the system implements this interface.

```typescript
// src/common/export/export.types.ts

export interface ColumnDef<T> {
  header: string;                                      // Column header text in Excel
  key: string;                                         // dot-notation key on T, e.g. "roles.0.name"
  width?: number;                                      // column width in Excel character units
  format?: (value: unknown, row: T, index: number) => string | number | Date;
}

export interface ExportConfig<T> {
  sheetName: string;                                   // Excel sheet name
  filename: string;                                    // Download filename (without .xlsx extension)
  columns: ColumnDef<T>[];                             // Column definitions in order
  fetcher: (filters?: ExportFilters) => Promise<T[]>; // Data fetcher — implementer's responsibility
  headerStyle?: boolean;                               // Whether to apply bold+bg header row (default true)
  freezeFirstRow?: boolean;                            // Whether to freeze header row (default true)
}

export interface ExportFilters {
  search?: string;
  status?: string;
  [key: string]: unknown;    // extensible for future modules
}

export interface ExportResult {
  buffer: Buffer;
  rowCount: number;
  filename: string;
}
```

### `ExcelBuilder` — Shared Build Function

```typescript
// src/common/export/excel.builder.ts
// Takes any ExportConfig<T> + filters → produces XLSX Buffer

export async function buildExcel<T>(
  config: ExportConfig<T>,
  filters?: ExportFilters,
): Promise<ExportResult>;
```

**Internal steps**:
1. `config.fetcher(filters)` → get rows
2. Create `exceljs.Workbook`, add sheet `config.sheetName`
3. Set column widths from `config.columns`
4. Write header row (bold, light-gray background if `headerStyle` enabled)
5. Freeze first row if `freezeFirstRow`
6. Map each row: for each column, resolve value via `key` + optional `format()`
7. `workbook.xlsx.writeBuffer()` → return `Buffer`
8. Return `{ buffer, rowCount: rows.length, filename: config.filename }`

### Public Export from `common/export/index.ts`

```typescript
export type { ExportConfig, ExportFilters, ExportResult, ColumnDef } from './export.types';
export { buildExcel } from './excel.builder';
```

---

## User Export Config — `src/modules/user/user.export.ts`

Implements `ExportConfig<UserSummary>` for the user module.

```typescript
// src/modules/user/user.export.ts

import type { ExportConfig } from '@common/export';
import type { UserSummary } from './user.types';
import { listAllUsersForExport } from './user.repository';

export const userExportConfig: ExportConfig<UserSummary> = {
  sheetName: 'Danh sách người dùng',
  filename: 'users-export',                   // controller appends -YYYY-MM-DD.xlsx
  columns: [
    { header: 'STT',        key: '__index',    width: 6,  format: (_, __, i) => i + 1 },
    { header: 'Họ tên',     key: 'displayName', width: 28 },
    { header: 'Email',      key: 'email',      width: 32 },
    { header: 'Trạng thái', key: 'status',     width: 14, format: formatStatus },
    { header: 'Vai trò',    key: 'roles',      width: 30, format: (roles) =>
        (roles as Array<{ name: string }>).map(r => r.name).join(', ') },
    { header: 'Ngày tạo',   key: 'createdAt',  width: 14, format: formatDateVN },
  ],
  fetcher: (filters) => listAllUsersForExport(filters),
};
```

---

## New Repository Method

```typescript
// src/modules/user/user.repository.ts — new method

export async function listAllUsersForExport(
  filters?: ExportFilters,
): Promise<UserSummary[]>;
```

- Same `WHERE` clause as `listUsers()` but **no `skip`/`take`** (no pagination)
- Returns `UserSummary[]` (same shape already used in list API)
- Max cap: 50,000 rows (safety guard; returns error above this)

---

## New Permission

| Code | Module | Action | Assigned to |
|------|--------|--------|-------------|
| `user.export` | user | export | ADMIN, SUPER_ADMIN |

Seed file to update: `backend/prisma/seeds/04_permissions.ts`
Role assignment seed: `backend/prisma/seeds/03_role-permissions.ts`

---

## No New DB Tables Required

The export feature is purely read + stream. No new Prisma models are needed.

---

## Frontend Entities

### `useExportFile` Hook (shared)

```typescript
// src/shared/hooks/useExportFile.ts

interface UseExportFileOptions {
  url: string;
  filename: string;
}

export function useExportFile(options: UseExportFileOptions): {
  download: (params?: Record<string, string>) => Promise<void>;
  isDownloading: boolean;
}
```

- Uses `fetch()` with `Authorization: Bearer <token>` header
- On success: creates `Blob` → `URL.createObjectURL()` → triggers `<a download>` → revokes URL
- On error: throws so caller can show toast

### `ExportButton` Component (shared UI)

```typescript
// src/shared/ui/ExportButton.tsx

interface ExportButtonProps {
  url: string;
  filename: string;
  params?: Record<string, string>;   // query params (filters)
  label?: string;                    // button label (default "Export Excel")
  className?: string;
}

export function ExportButton(props: ExportButtonProps): JSX.Element;
```

- Wraps `useExportFile`
- Shows loading spinner while `isDownloading`
- Shows `toast.success` / `toast.error` internally
- Returns `<Button>` with `<Download>` icon (lucide-react)
