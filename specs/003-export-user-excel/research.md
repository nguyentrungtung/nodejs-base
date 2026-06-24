# Research: Export User List to Excel

**Phase 0 output for `/speckit-plan`**
**Date**: 2026-06-23

---

## Decision 1 — XLSX Library (Backend)

**Decision**: `exceljs` v4.x

**Rationale**:
- Native TypeScript types
- Rich formatting: cell styles, column widths, auto-filter, frozen header row
- Streaming API (`WorkbookWriter`) for large datasets without OOM risk
- Active maintenance; compatible with Node 20

**Alternatives considered**:
| Library | Why rejected |
|---------|-------------|
| `xlsx` (SheetJS) | GPL license; poor TypeScript support in community edition |
| `fast-xlsx` | Write-only, no formatting support |
| `csv-stringify` | Wrong format — spec requires `.xlsx` |

---

## Decision 2 — Export Architecture Pattern

**Decision**: Generic `ExportConfig<T>` interface + `ExcelBuilder` function in `src/common/export/`

**Rationale** (from user input):
- Export flow is designed ONCE as a shared core library
- Each domain module provides only a lightweight config object: column definitions + data fetcher
- Future exports (roles, audit log, media) just implement `ExportConfig<T>` — zero boilerplate repeat
- Follows P2 (Modular Monolith) and P3 (Layered Architecture) from Constitution

**Pattern sketch**:
```
common/export/
  ExportConfig<T> interface     ← abstract contract
  ExcelBuilder.build(config)    ← one shared implementation
  
modules/user/user.export.ts     ← implements ExportConfig<UserSummary>
modules/role/role.export.ts     ← (future) implements ExportConfig<RoleSummary>
modules/audit/audit.export.ts   ← (future) implements ExportConfig<AuditLog>
```

**Alternatives considered**:
- Inline export per module: rejected — duplicates ~80 lines of workbook logic per module
- Separate NestJS-style ExportService class: rejected — over-engineering for current scale; functional approach simpler

---

## Decision 3 — Frontend Download Strategy

**Decision**: `window.location` or `<a download>` triggered by a raw `fetch()` with `Authorization` header, then convert to `Blob` URL

**Rationale**:
- Direct `<a href="/api/export">` won't send Bearer token
- `fetch()` + `response.blob()` + `URL.createObjectURL()` handles auth correctly
- Consistent with existing `fetch`-based SSE pattern already in codebase

**Reusable hook**: `useExportFile(url, filename)` in `shared/hooks/` — returns `{ download, isDownloading }`, reusable for any future export endpoint.

---

## Decision 4 — New Permission Code

**Decision**: Introduce `user.export` permission code

**Rationale**:
- FR-001 requires export to be permission-gated
- Pattern matches existing `module.action` convention (P23 in CLAUDE.md)
- Assigned by default to `SUPER_ADMIN` and `ADMIN` roles (seed update)

---

## Decision 5 — Audit Log

**Decision**: Reuse existing `auditLog()` helper in `modules/audit/`

**Rationale**: Already used in `user.service.ts` for create/update/delete. Export is a read-with-side-effect — should be audited.

**Entry fields**: `action: 'user.exported'`, `actorId`, `entityType: 'User'`, `metadata: { rowCount, filters }`

---

## Resolved Clarifications

| Question | Answer |
|----------|--------|
| Sync vs async export? | Synchronous for ≤10,000 users (p95 < 5s). Async job queue deferred. |
| Pagination in export? | None — `listAllForExport()` bypasses pagination, applies same WHERE filters |
| File encoding? | UTF-8 (exceljs default); Vietnamese renders correctly |
| Date format? | `DD/MM/YYYY` (Vietnamese locale) |
| Which roles can export? | Users with `user.export` permission (ADMIN + SUPER_ADMIN by default) |
