# Developer Quickstart: Maintenance Mode

## Prerequisites

- Backend chạy: `cd backend && npm run dev`
- Frontend chạy: `cd frontend && npm run dev`
- DB seeded: `cd backend && npx prisma db seed` (seeds permission + settings tự động)

---

## Manual Smoke Test Checklist

### Test 1 — Super Admin bật bảo trì

```bash
# 1. Login as Super Admin
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email": "admin@example.com", "password": "Admin@123"}'
# → Lưu access_token

# 2. Bật bảo trì
curl -X PATCH http://localhost:3000/api/v1/settings/system.maintenance_mode \
  -H "Authorization: Bearer <access_token>" \
  -H 'Content-Type: application/json' \
  -d '{"value": true}'
# → 200 OK

# 3. Regular User gọi API (không có token)
curl http://localhost:3000/api/v1/users
# → 503 { "error": { "code": "MAINTENANCE_MODE" } }

# 4. Whitelisted endpoint vẫn hoạt động
curl http://localhost:3000/api/v1/settings/public
# → 200 (bao gồm system.maintenance_mode: true)

# 5. Super Admin bypass — API vẫn hoạt động
curl http://localhost:3000/api/v1/users \
  -H "Authorization: Bearer <super_admin_token>"
# → 200 OK (vì có maintenance.bypass permission)
```

### Test 2 — Frontend flow

1. Bật bảo trì (Test 1 step 2)
2. Mở browser, đăng nhập bằng Regular User
3. **Expected**: Bị redirect về `/maintenance` ngay sau khi vào Dashboard
4. Trang `/maintenance` hiển thị thông báo đúng
5. Đăng nhập bằng Super Admin → **Expected**: Vào Dashboard bình thường

### Test 3 — Super Admin tắt bảo trì

```bash
curl -X PATCH http://localhost:3000/api/v1/settings/system.maintenance_mode \
  -H "Authorization: Bearer <super_admin_token>" \
  -H 'Content-Type: application/json' \
  -d '{"value": false}'
```

6. Regular User tải lại trang `/maintenance` → **Expected**: Redirect về `/` hoặc hiển thị nút "Đăng nhập" tích cực

### Test 4 — Maintenance Message

```bash
curl -X PATCH http://localhost:3000/api/v1/settings/system.maintenance_message \
  -H "Authorization: Bearer <super_admin_token>" \
  -H 'Content-Type: application/json' \
  -d '{"value": "Hệ thống sẽ trở lại lúc 14:00 hôm nay"}'
```

1. Bật bảo trì
2. Xem trang `/maintenance`
3. **Expected**: Hiển thị "Hệ thống sẽ trở lại lúc 14:00 hôm nay"

### Test 5 — Settings UI (MaintenanceForm)

1. Đăng nhập Super Admin
2. Vào **Cài đặt → Hệ thống → tab Bảo trì**
3. Bật toggle "Chế độ bảo trì"
4. Nhập thông điệp tùy chỉnh
5. Nhấn Lưu
6. **Expected**: Toast success; kiểm tra bằng Test 1 step 3

---

## Key Files Reference

| Layer | File | Role |
|-------|------|------|
| Middleware | `backend/src/common/middleware/maintenance.middleware.ts` | Checks DB + bypass permission |
| App wiring | `backend/src/app.ts` | `app.use(maintenanceMiddleware)` before routes |
| Settings seed | `backend/prisma/seeds/05_settings.ts` | Initial `system.maintenance_mode: false` |
| Permission seed | `backend/prisma/seeds/01_permissions.ts` | `maintenance.bypass` permission |
| Frontend page | `frontend/src/pages/MaintenancePage.tsx` | Maintenance UI |
| Frontend guard | `frontend/src/app/router.tsx` | `MaintenanceGuard` component |
| Axios interceptor | `frontend/src/shared/api/client.ts` | 503 → redirect /maintenance |
| Settings UI | `frontend/src/features/settings/MaintenanceForm.tsx` | Toggle + message input |

---

## Troubleshooting

**Maintenance mode bật nhưng Super Admin bị block?**
→ Kiểm tra token có chứa `maintenance.bypass` trong `permissions[]` không: decode JWT payload

**Trang /maintenance không hiển thị message tùy chỉnh?**
→ Kiểm tra `GET /api/v1/settings/public` có trả về `system.maintenance_message` không
→ Kiểm tra setting có `isPublic: true` trong DB

**Frontend không redirect về /maintenance?**
→ Kiểm tra `usePublicSettings()` đang gọi API public đúng endpoint
→ Kiểm tra `MaintenanceGuard` đang đọc `publicSettings?.['system.maintenance_mode']` đúng key
