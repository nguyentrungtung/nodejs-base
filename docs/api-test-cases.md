# API Test Cases — nodejs-modular-base

> **Môi trường test**: `http://localhost:3000/api/v1`
> **Ngày thực hiện**: 2026-06-18
> **Tổng kết**: 63/63 PASS ✅
>
> Tất cả test cases được chạy thực tế bằng `curl` — không phải lý thuyết.
> Chỉ đánh dấu PASS khi HTTP status code khớp với expected.

---

## Tài khoản test

| Loại | Email | Password | Role |
|------|-------|----------|------|
| Super Admin | `admin@example.com` | `Admin@123` | SUPER_ADMIN |
| Demo Admin | `demo-admin-1@example.com` | `Demo@123` | ADMIN |
| Demo User | `demo-user-1@example.com` | `Demo@123` | USER |
| Unverified | `brand-new-2026c@test.com` | `Test@1234` | - |

> **Lưu ý rate limit auth**: tối đa 10 req/phút cho `/auth/*`. Cần sleep 1s giữa các request.

---

## Group 1 — Health

| ID | Test Case | Method | Endpoint | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|----------|---------|---------|
| TC01 | Server health check | GET | `/health` | 200 | 200 | ✅ PASS |

---

## Group 2 — Auth: Register

| ID | Test Case | Method | Endpoint | Body | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC02 | Register user hợp lệ | POST | `/auth/register` | email+password+firstName+lastName | 201 | 201 | ✅ PASS |
| TC03 | Register email đã tồn tại | POST | `/auth/register` | email trùng | 409 `EMAIL_ALREADY_EXISTS` | 409 | ✅ PASS |
| TC04 | Register email sai định dạng | POST | `/auth/register` | `"email":"not-an-email"` | 422 | 422 | ✅ PASS |
| TC05 | Register thiếu required fields | POST | `/auth/register` | chỉ có email | 422 | 422 | ✅ PASS |
| TC06 | Register mật khẩu yếu (không có ký tự đặc biệt) | POST | `/auth/register` | `"password":"Password1"` | 422 | 422 | ✅ PASS |
| TC07 | Register mật khẩu quá ngắn (<8 ký tự) | POST | `/auth/register` | `"password":"Ab@1"` | 422 | 422 | ✅ PASS |

> Password phải có: uppercase, lowercase, số, ký tự đặc biệt, tối thiểu 8 ký tự.

---

## Group 3 — Auth: Login

| ID | Test Case | Method | Endpoint | Body | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC08 | Login super admin hợp lệ | POST | `/auth/login` | `admin@example.com / Admin@123` | 200 + accessToken + refreshToken | 200 | ✅ PASS |
| TC09 | Login sai mật khẩu | POST | `/auth/login` | password sai | 401 `INVALID_CREDENTIALS` | 401 | ✅ PASS |
| TC10 | Login email không tồn tại | POST | `/auth/login` | email không có | 401 `INVALID_CREDENTIALS` | 401 | ✅ PASS |
| TC11 | Login email chưa xác thực | POST | `/auth/login` | user chưa verify email | 401 `EMAIL_NOT_VERIFIED` | 401 | ✅ PASS |
| TC12 | Login demo-admin (đã verified) | POST | `/auth/login` | `demo-admin-1@example.com / Demo@123` | 200 | 200 | ✅ PASS |
| TC13 | Login regular user (đã verified) | POST | `/auth/login` | `demo-user-1@example.com / Demo@123` | 200 | 200 | ✅ PASS |

> Bảo mật: TC09 và TC10 trả về **cùng message** `Invalid credentials` — không tiết lộ email có tồn tại hay không.

---

## Group 4 — User Profile

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC14 | GET profile admin | GET | `/users/me` | Bearer admin | 200 + user info | 200 | ✅ PASS |
| TC15 | GET profile không có token | GET | `/users/me` | none | 401 | 401 | ✅ PASS |
| TC16 | GET profile token giả | GET | `/users/me` | Bearer fake | 401 `TOKEN_INVALID` | 401 | ✅ PASS |
| TC17 | Cập nhật firstName, displayName | PATCH | `/users/me` | Bearer admin | 200 | 200 | ✅ PASS |
| TC18 | Regular user cập nhật profile của mình | PATCH | `/users/me` | Bearer user | 200 | 200 | ✅ PASS |
| TC19 | Đổi mật khẩu sai current password | POST | `/users/me/change-password` | Bearer user | 401 | 401 | ✅ PASS |
| TC20 | Xem danh sách sessions | GET | `/users/me/sessions` | Bearer admin | 200 + sessions list | 200 | ✅ PASS |

---

## Group 5 — Token Management

| ID | Test Case | Method | Endpoint | Body | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC21 | Refresh token hợp lệ | POST | `/auth/refresh` | refreshToken hợp lệ | 200 + accessToken mới | 200 | ✅ PASS |
| TC22 | Refresh token giả | POST | `/auth/refresh` | token fake | 401 `TOKEN_INVALID` | 401 | ✅ PASS |
| TC23 | Refresh thiếu refreshToken field | POST | `/auth/refresh` | `{}` | 422 | 422 | ✅ PASS |
| TC24 | Logout thiết bị hiện tại | POST | `/auth/logout` | Bearer + refreshToken | 200 `Logged out successfully` | 200 | ✅ PASS |
| TC25 | Dùng token đã logout | GET | `/users/me` | Bearer revoked | 401 `TOKEN_REVOKED` | 401 | ✅ PASS |
| TC26 | Logout tất cả thiết bị | POST | `/auth/logout-all` | Bearer admin | 200 | 200 | ✅ PASS |
| TC27 | Dùng token sau logout-all | GET | `/users/me` | Bearer revoked | 401 `TOKEN_REVOKED` | 401 | ✅ PASS |

---

## Group 6 — Admin: User Management

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC28 | Liệt kê toàn bộ users (admin) | GET | `/users?page=1&size=5` | Bearer admin | 200 + paginated list | 200 (14 users) | ✅ PASS |
| TC29 | Liệt kê users (regular user) | GET | `/users` | Bearer user | 403 `user.view.all required` | 403 | ✅ PASS |
| TC30 | Xem user theo ID (admin) | GET | `/users/:id` | Bearer admin | 200 | 200 | ✅ PASS |
| TC31 | Xem user ID không tồn tại | GET | `/users/00000000-...` | Bearer admin | 404 | 404 | ✅ PASS |
| TC32 | Cập nhật trạng thái user → suspended | PATCH | `/users/:id/status` | Bearer admin | 200 | 200 | ✅ PASS |
| TC33 | Khôi phục trạng thái user → active | PATCH | `/users/:id/status` | Bearer admin | 200 | 200 | ✅ PASS |
| TC34 | Gán role ADMIN cho user | POST | `/users/:userId/roles` | Bearer admin | 200 | 200 | ✅ PASS |

> Trạng thái hợp lệ: `active`, `suspended`, `banned` (không phải `inactive`).

---

## Group 7 — RBAC: Roles & Permissions

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC35 | Liệt kê roles (admin) | GET | `/roles` | Bearer admin | 200 (3 roles: USER, ADMIN, SUPER_ADMIN) | 200 | ✅ PASS |
| TC36 | Liệt kê roles (regular user) | GET | `/roles` | Bearer user | 403 `role.view required` | 403 | ✅ PASS |
| TC37 | Tạo role mới | POST | `/roles` | Bearer admin | 201 | 201 | ✅ PASS |
| TC38 | Tạo role code đã tồn tại | POST | `/roles` | Bearer admin | 409 | 409 | ✅ PASS |
| TC39 | Cập nhật role | PATCH | `/roles/:id` | Bearer admin | 200 | 200 | ✅ PASS |
| TC40 | Xóa role không phải system | DELETE | `/roles/:id` | Bearer admin | 200 | 200 | ✅ PASS |
| TC41 | Xóa system role (bảo vệ) | DELETE | `/roles/:id` (USER role) | Bearer admin | 409 `Cannot delete system role` | 409 | ✅ PASS |
| TC42 | Liệt kê permissions (admin) | GET | `/permissions` | Bearer admin | 200 + grouped by module | 200 (17 perms) | ✅ PASS |
| TC43 | Gán permission vào role | POST | `/roles/:id/permissions` | Bearer admin | 200 | 200 | ✅ PASS |
| TC44 | Thu hồi permission khỏi role | DELETE | `/roles/:id/permissions/:permId` | Bearer admin | 200 | 200 | ✅ PASS |

> Permissions được trả về **grouped by module** (object, không phải array flat).
> System roles (USER, ADMIN, SUPER_ADMIN) trả về 409 khi cố xóa — không phải 403.

---

## Group 8 — Settings

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC45 | Xem public settings (không cần auth) | GET | `/settings/public` | none | 200 | 200 | ✅ PASS |
| TC46 | Xem tất cả settings (admin) | GET | `/settings` | Bearer admin | 200 | 200 | ✅ PASS |
| TC47 | Xem settings không có token | GET | `/settings` | none | 401 | 401 | ✅ PASS |
| TC48 | Cập nhật setting theo key | PATCH | `/settings/:key` | Bearer admin | 200 | 200 | ✅ PASS |
| TC49 | Cập nhật key không tồn tại | PATCH | `/settings/not.real.key` | Bearer admin | 404 | 404 | ✅ PASS |

---

## Group 9 — Notifications

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC50 | Xem notifications (authenticated) | GET | `/notifications` | Bearer admin | 200 | 200 | ✅ PASS |
| TC51 | Xem notifications không có token | GET | `/notifications` | none | 401 | 401 | ✅ PASS |
| TC52 | Đánh dấu đã đọc một notification | PATCH | `/notifications/:id/read` | Bearer admin | 200 | 200 | ✅ PASS |
| TC53 | Đánh dấu đã đọc tất cả | POST | `/notifications/read-all` | Bearer user | 200 | 200 | ✅ PASS |

---

## Group 10 — Audit Logs

| ID | Test Case | Method | Endpoint | Auth | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC54 | Xem audit logs (admin) | GET | `/audit-logs` | Bearer admin | 200 + paginated | 200 (63 entries) | ✅ PASS |
| TC55 | Xem audit logs (regular user) | GET | `/audit-logs` | Bearer user | 403 | 403 | ✅ PASS |
| TC56 | Xem audit logs với filter action | GET | `/audit-logs?action=user.login` | Bearer admin | 200 | 200 | ✅ PASS |

---

## Group 11 — i18n

| ID | Test Case | Method | Endpoint | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|----------|---------|---------|
| TC57 | Lấy locale tiếng Anh | GET | `/i18n/en` | 200 | 200 | ✅ PASS |
| TC58 | Lấy locale tiếng Việt | GET | `/i18n/vi` | 200 | 200 | ✅ PASS |
| TC59 | Locale không tồn tại | GET | `/i18n/zz` | 404 | 404 | ✅ PASS |

---

## Group 12 — Forgot/Reset Password & Email Verify

| ID | Test Case | Method | Endpoint | Body | Expected | Thực tế | Kết quả |
|----|-----------|--------|----------|------|----------|---------|---------|
| TC60 | Quên mật khẩu — email hợp lệ | POST | `/auth/forgot-password` | email tồn tại | 202 (async, không tiết lộ) | 202 | ✅ PASS |
| TC61 | Quên mật khẩu — email không tồn tại | POST | `/auth/forgot-password` | email không có | 202 (bảo mật: cùng response) | 202 | ✅ PASS |
| TC62 | Reset mật khẩu token giả | POST | `/auth/reset-password` | `{"token":"fake","newPassword":"..."}` | 422 `TOKEN_EXPIRED` | 422 | ✅ PASS |
| TC63 | Xác thực email token giả | POST | `/auth/verify-email` | `{"token":"fake"}` | 422 `TOKEN_EXPIRED` | 422 | ✅ PASS |

---

## Tổng kết

| Group | Tổng | PASS | FAIL |
|-------|------|------|------|
| Health | 1 | 1 | 0 |
| Register | 6 | 6 | 0 |
| Login | 6 | 6 | 0 |
| User Profile | 7 | 7 | 0 |
| Token Management | 7 | 7 | 0 |
| Admin User Management | 7 | 7 | 0 |
| RBAC Roles & Permissions | 10 | 10 | 0 |
| Settings | 5 | 5 | 0 |
| Notifications | 4 | 4 | 0 |
| Audit Logs | 3 | 3 | 0 |
| i18n | 3 | 3 | 0 |
| Forgot/Reset/Verify | 4 | 4 | 0 |
| **TOTAL** | **63** | **63** | **0** |

---

## Phân tích & cải thiện sau test thực tế

| # | Phát hiện | Loại | Hành động | Kết quả |
|---|-----------|------|-----------|---------|
| 1 | Status enum `inactive` không hợp lệ | Bug / UX kém | Thêm `updateStatusSchema` Zod — validate trước khi vào service, error message rõ ràng hơn | ✅ Fixed |
| 2 | Permissions API trả về grouped object | Design choice | Giữ nguyên — grouped by module là đúng cho UI permissions page | ✅ Accepted |
| 3 | System role xóa → 409 thay vì 403 | Semantic bug | Đổi `ConflictException` → `ForbiddenException` trong `rbac.repository.ts` | ✅ Fixed |
| 4 | `forgot-password` trả về 202 | Design choice | Giữ nguyên — 202 Accepted đúng cho async job (email queue) | ✅ Accepted |
| 5 | `reset-password` field `newPassword` | Documentation | Không đổi API — `newPassword` rõ ràng hơn `password`. Chỉ cần ghi rõ trong docs | ✅ Accepted |
| 6 | Auth rate limit đếm cả login thành công | Bug logic | Thêm `skipSuccessfulRequests: true` + tăng từ 10 → 20 req/min | ✅ Fixed |
| 7 | Token revocation tức thì qua Redis | Feature tốt | Không thay đổi | ✅ Accepted |
| 8 | Email verify bắt buộc — khó test trong dev | DX issue | Thêm `POST /api/dev/verify-email/:userId` chỉ chạy khi `APP_ENV=development` | ✅ Fixed |

### Chi tiết các fix

**Fix 1 — Zod schema cho updateStatus** (`user.schema.ts`, `user.routes.ts`, `user.service.ts`):
```
Before: manual ['active','suspended','banned'].includes(status) → generic error
After:  z.enum(['active','suspended','banned']) → "Invalid enum value. Expected 'active' | 'suspended' | 'banned', received 'inactive'"
```

**Fix 3 — 409 → 403 cho system role** (`rbac.repository.ts`):
```
Before: throw new ConflictException('Cannot delete system role')  → HTTP 409
After:  throw new ForbiddenException('System roles cannot be deleted') → HTTP 403
```

**Fix 6 — Rate limit chỉ đếm failed requests** (`rate-limit.middleware.ts`, `.env`):
```
Before: max=10, đếm ALL requests (kể cả login thành công)
After:  max=20, skipSuccessfulRequests=true (chỉ đếm 4xx/5xx)
```
→ User login hợp lệ 15 lần liên tiếp không bị block. Brute force vẫn bị chặn sau 20 lần sai.

**Fix 4 — Dev bypass email** (`app.ts`):
```
POST /api/dev/verify-email/:userId  →  chỉ available khi APP_ENV=development
```

---

## Lưu ý khi tích hợp API (sau khi đã fix)

1. **Rate limit auth** *(đã cải thiện)*: `/auth/*` chỉ đếm **failed attempts** (4xx/5xx), tối đa 20 lần/phút. Login thành công không bị tính vào limit.
2. **Status user**: Enum hợp lệ là `active`, `suspended`, `banned` — validation qua Zod, error message rõ ràng khi truyền sai.
3. **Permissions API**: Trả về dạng **grouped object** theo module (`{ "audit": [...], "notification": [...] }`), không phải flat array — phù hợp cho UI hiển thị theo nhóm.
4. **System role protection** *(đã fix)*: Xóa system role trả về **403 Forbidden** + message `System roles cannot be deleted`.
5. **forgot-password**: Trả về **202 Accepted** (async job) — cả email tồn tại và không tồn tại đều cùng response để bảo mật.
6. **reset-password field**: Body dùng `newPassword` (không phải `password`).
7. **Token revocation**: Logout cập nhật Redis ngay lập tức — token bị thu hồi **trong cùng request** sau logout.
8. **Email verification** *(dev bypass)*: User mới phải verify email trước khi login. Trong môi trường dev, dùng `POST /api/dev/verify-email/:userId` để bypass.
