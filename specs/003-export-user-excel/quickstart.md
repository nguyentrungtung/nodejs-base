# Developer Quickstart: Export User Excel

**Goal**: Add Excel export to any module in ≤ 30 minutes using the shared `ExportConfig<T>` pattern.

---

## Step 1 — Install `exceljs` (one-time)

```bash
cd backend && npm install exceljs
```

---

## Step 2 — The shared builder already exists (don't touch it)

```
backend/src/common/export/
├── export.types.ts   ← ExportConfig<T>, ColumnDef, ExportFilters, ExportResult
├── excel.builder.ts  ← buildExcel<T>(config, filters?) → ExportResult
└── index.ts          ← re-exports all public types + buildExcel
```

---

## Step 3 — To add export to a NEW module (e.g., roles)

### 3a. Add a repository method (no pagination)

```typescript
// modules/role/role.repository.ts
export async function listAllRolesForExport(filters?: ExportFilters): Promise<RoleSummary[]> {
  return prisma.role.findMany({
    where: { deletedAt: null, ...(filters?.search ? { name: { contains: filters.search } } : {}) },
    include: { rolePermissions: { include: { permission: true } } },
    orderBy: { createdAt: 'desc' },
  });
}
```

### 3b. Create an export config file

```typescript
// modules/role/role.export.ts
import type { ExportConfig } from '@common/export';
import type { RoleSummary } from './role.types';
import { listAllRolesForExport } from './role.repository';

export const roleExportConfig: ExportConfig<RoleSummary> = {
  sheetName: 'Danh sách vai trò',
  filename: 'roles-export',
  columns: [
    { header: 'STT',          key: '__index',          width: 6,  format: (_, __, i) => i + 1 },
    { header: 'Mã vai trò',   key: 'code',             width: 20 },
    { header: 'Tên vai trò',  key: 'name',             width: 28 },
    { header: 'Loại',         key: 'isSystem',         width: 12, format: (v) => v ? 'Hệ thống' : 'Tùy chỉnh' },
    { header: 'Số quyền',     key: 'permissionCount',  width: 12 },
    { header: 'Ngày tạo',     key: 'createdAt',        width: 14, format: formatDateVN },
  ],
  fetcher: (filters) => listAllRolesForExport(filters),
};
```

### 3c. Add controller handler (copy-paste template)

```typescript
// modules/role/role.controller.ts
import { buildExcel } from '@common/export';
import { roleExportConfig } from './role.export';

export async function exportRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const filters = { search: req.query.search as string | undefined };
    const { buffer, rowCount, filename } = await buildExcel(roleExportConfig, filters);
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}-${date}.xlsx"`);
    res.setHeader('X-Export-Count', rowCount);
    res.send(buffer);
  } catch (e) {
    next(e);
  }
}
```

### 3d. Register route (before generic `/:id` routes)

```typescript
// modules/role/role.routes.ts
roleRouter.get('/roles/export', authMiddleware, requirePermission('role.export'), exportRoles);
```

### 3e. Add permission seed entry

```typescript
// prisma/seeds/04_permissions.ts
{ code: 'role.export', module: 'role', action: 'export', description: 'Export role list to Excel' }
```

---

## Frontend — Add Export Button (30 seconds)

```tsx
// In any page component
import { ExportButton } from '@shared/ui/ExportButton';

// Inside JSX — reads current search/status from URL params automatically
<ExportButton
  url="/api/v1/users/export"
  filename="users-export"
  params={{ search: searchTerm, status: statusFilter }}
/>
```

The `ExportButton` component handles: auth header, loading state, blob download, success/error toast.

---

## Testing Export Locally

```bash
# 1. Get token
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"Admin123!"}' | jq -r '.data.accessToken')

# 2. Download export
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/users/export?status=active" \
  -o users-export.xlsx

# 3. Check row count header
curl -I -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/users/export" | grep X-Export-Count
```
