# Data Model: Maintenance Mode

**No new tables required.** Tính năng này dùng bảng `tbl_settings` đã có sẵn (module Settings, P19.4).

---

## Existing Entities Used

### Setting (tbl_settings)

```prisma
model Setting {
  key       String   @id            // e.g. "system.maintenance_mode"
  value     Json                    // true/false | "string message"
  type      String                  // "boolean" | "string"
  group     String                  // "system"
  isPublic  Boolean  @default(false) // true → exposed at /api/v1/settings/public
  updatedBy String?
  updatedAt DateTime @updatedAt
  @@map("tbl_settings")
}
```

### Seeded Records

| key | value | type | group | isPublic |
|-----|-------|------|-------|----------|
| `system.maintenance_mode` | `false` | `boolean` | `system` | `true` |
| `system.maintenance_message` | `"Hệ thống đang được bảo trì. Vui lòng quay lại sau."` | `string` | `system` | `true` |

### Permission (tbl_permissions)

| code | module | description |
|------|--------|-------------|
| `maintenance.bypass` | `system` | Bypass maintenance mode |

**SUPER_ADMIN** receives `maintenance.bypass` automatically via `03_role-permissions.ts` (assigns all permissions to SUPER_ADMIN role).

---

## Access Patterns

| Operation | Who | Endpoint | Auth Required |
|-----------|-----|----------|---------------|
| Read maintenance status | Anyone (Frontend bootstrap) | `GET /api/v1/settings/public` | No |
| Toggle maintenance on/off | Super Admin | `PATCH /api/v1/settings/system.maintenance_mode` | Yes + `settings.manage` permission |
| Set maintenance message | Super Admin | `PATCH /api/v1/settings/system.maintenance_message` | Yes + `settings.manage` permission |

---

## State Transitions

```
system.maintenance_mode:
  false (default) ←→ true

  false → true: Super Admin saves Settings form with toggle ON
  true → false: Super Admin saves Settings form with toggle OFF

  Effect of true:
    - All API requests (except whitelist) → HTTP 503 MAINTENANCE_MODE
    - Frontend MaintenanceGuard → redirect /maintenance
    - Axios interceptor → redirect /maintenance on 503
```
