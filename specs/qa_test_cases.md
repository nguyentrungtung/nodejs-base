# Đặc tả Kịch bản Kiểm thử (QA Test Cases Specification)

Tài liệu này định nghĩa chi tiết các kịch bản kiểm thử (Test Cases) theo chuẩn User Story chuyên nghiệp cho toàn bộ hệ thống. Các kịch bản bao gồm kiểm tra API, cấu trúc Response, mã lỗi HTTP, luồng người dùng (User Workflow) và phân quyền kiểm soát truy cập (RBAC).

---

## 1. Cấu trúc Response chuẩn của Hệ thống (API Contract)

### Phản hồi Thành công (Success Envelope)
* **HTTP Status**: `200 OK` / `201 Created` / `204 No Content`
* **JSON Structure**:
  ```json
  {
    "success": true,
    "data": { ... } // hoặc array [ ... ]
  }
  ```

### Phản hồi Thất bại (Error Envelope)
* **HTTP Status**: `400` / `401` / `403` / `404` / `409` / `422` / `500`
* **JSON Structure**:
  ```json
  {
    "success": false,
    "error": {
      "code": "ERROR_CODE_STRING",
      "message": "Thông điệp lỗi chi tiết",
      "details": { ... } // Chi tiết lỗi (nếu có, ví dụ lỗi validation)
    },
    "correlationId": "uuid-correlation-id"
  }
  ```

---

## 2. Kịch bản Kiểm thử theo Module Nghiệp vụ

### 2.1. Module Xác thực & MFA (Authentication & 2FA Lifecycle)

#### User Story 1: Đăng ký & Đăng nhập cơ bản
* **Scenario 1.1: Đăng ký tài khoản mới thành công (Happy Path)**
  - **API**: `POST /api/v1/auth/register`
  - **Payload**: `{ "email": "user@example.com", "password": "Password123!", "firstName": "John", "lastName": "Doe" }`
  - **Expectation**: HTTP `201 Created`, Response body khớp cấu trúc Success Envelope. Nhận link xác thực qua Email.
* **Scenario 1.2: Đăng ký với Email đã tồn tại (Negative Path)**
  - **API**: `POST /api/v1/auth/register`
  - **Expectation**: HTTP `409 Conflict`, `error.code` = `EMAIL_ALREADY_EXISTS`.
* **Scenario 1.3: Đăng ký với mật khẩu yếu (Boundary Check)**
  - **API**: `POST /api/v1/auth/register`
  - **Payload**: Mật khẩu ít hơn 8 ký tự hoặc thiếu ký tự đặc biệt.
  - **Expectation**: HTTP `422 Unprocessable Entity`, `error.code` = `VALIDATION_ERROR`, chi tiết lỗi ghi ở `error.details`.
* **Scenario 1.4: Đăng nhập thành công (Happy Path)**
  - **API**: `POST /api/v1/auth/login`
  - **Payload**: `{ "email": "user@example.com", "password": "Password123!" }`
  - **Expectation**: HTTP `200 OK`, `data` trả về `accessToken` và cookie chứa `refreshToken`.

#### User Story 2: Thiết lập & Đăng nhập 2FA
* **Scenario 2.1: Bắt đầu thiết lập 2FA (Happy Path)**
  - **API**: `POST /api/v1/users/me/2fa/setup` (Yêu cầu Authorization header Bearer token)
  - **Expectation**: HTTP `200 OK`, trả về `secret`, `qrCodeDataUrl` và `setupToken`. Trạng thái 2FA của user vẫn là `enabled: false`.
* **Scenario 2.2: Xác nhận kích hoạt 2FA với mã TOTP sai (Negative Path)**
  - **API**: `POST /api/v1/users/me/2fa/confirm`
  - **Payload**: `{ "setupToken": "token-setup-abc", "totpCode": "000000" }`
  - **Expectation**: HTTP `401 Unauthorized`, `error.code` = `TOTP_INVALID`.
* **Scenario 2.3: Xác nhận kích hoạt 2FA thành công (Happy Path)**
  - **API**: `POST /api/v1/users/me/2fa/confirm`
  - **Payload**: `{ "setupToken": "token-setup-abc", "totpCode": "mã_TOTP_đúng_từ_Google_Authenticator" }`
  - **Expectation**: HTTP `200 OK`, trả về danh sách `backupCodes` (ví dụ: 10 mã). Trạng thái 2FA của user cập nhật thành `enabled: true`.
* **Scenario 2.4: Đăng nhập bước 2 bằng mã TOTP (Happy Path)**
  - **API**: `POST /api/v1/auth/2fa/verify`
  - **Payload**: `{ "challengeToken": "token-challenge-xyz", "totpCode": "mã_TOTP_đúng" }`
  - **Expectation**: HTTP `200 OK`, trả về token cặp đăng nhập hoàn tất.
* **Scenario 2.5: Đăng nhập bước 2 bằng Backup Code (Happy Path)**
  - **API**: `POST /api/v1/auth/2fa/verify`
  - **Payload**: `{ "challengeToken": "token-challenge-xyz", "totpCode": "mã_backup_chưa_sử_dụng" }`
  - **Expectation**: HTTP `200 OK`. Mã backup vừa dùng sẽ bị vô hiệu hóa (không thể dùng lại ở lần sau).

---

## 3. Kiểm soát Quyền truy cập (RBAC / Permission Controls)

#### User Story 3: Bảo vệ API Admin
* **Scenario 3.1: Người dùng thường truy cập tài nguyên Admin (Negative Path)**
  - **API**: `GET /api/v1/users` (Xem danh sách tất cả user trong hệ thống)
  - **Headers**: Bearer token của tài khoản có Role = `USER`
  - **Expectation**: HTTP `403 Forbidden`, `error.code` = `FORBIDDEN`, `error.message` có chứa thông tin quyền bị thiếu (`user.view.all`).
* **Scenario 3.2: Admin truy cập tài nguyên Admin thành công (Happy Path)**
  - **API**: `GET /api/v1/users`
  - **Headers**: Bearer token của Role = `ADMIN` hoặc `SUPER_ADMIN`
  - **Expectation**: HTTP `200 OK`, nhận danh sách người dùng.

---

## 4. Quản lý Tệp tin & Thư mục (Storage & Media Library)

#### User Story 4: Quản lý File cá nhân & Quyền sở hữu (IDOR Check)
* **Scenario 4.1: Tải lên tệp thành công (Happy Path)**
  - **API**: `POST /api/v1/files/upload` (Form-data chứa `file`)
  - **Expectation**: HTTP `201 Created`, trả về thông tin file và `uploadedBy` khớp với ID của người dùng đăng nhập.
* **Scenario 4.2: Lấy thông tin tệp tin của chính mình (Happy Path)**
  - **API**: `GET /api/v1/files/{fileId_của_mình}`
  - **Expectation**: HTTP `200 OK`, trả về metadata của file.
* **Scenario 4.3: Người dùng B truy vấn thông tin tệp tin riêng tư của người dùng A (IDOR Vulnerability Check)**
  - **API**: `GET /api/v1/files/{fileId_của_User_A}`
  - **Headers**: Bearer token của User B (có quyền `storage.view` nhưng chỉ được phép xem file của chính mình).
  - **Expectation mong muốn (Secure)**: HTTP `404 Not Found` hoặc `403 Forbidden`.
  - **Hành vi hiện tại (Vulnerable)**: HTTP `200 OK` (User B đọc được siêu dữ liệu file của User A).
* **Scenario 4.4: Người dùng B xóa hoặc đổi tên tệp tin của người dùng A (IDOR Check)**
  - **API**: `DELETE /api/v1/files/{fileId_của_User_A}` / `PATCH /api/v1/files/{fileId_của_User_A}`
  - **Headers**: Bearer token của User B.
  - **Expectation mong muốn**: HTTP `403 Forbidden` / `404 Not Found`.

---

## 5. Lịch sự kiện & Tiến trình Xóa mềm (Event Calendar & Soft Delete Pipeline)

#### User Story 5: Xóa sự kiện & Dọn dẹp thông báo (P34 Delete Pipeline)
* **Scenario 5.1: Xóa sự kiện thành công (Happy Path)**
  - **API**: `DELETE /api/v1/events/{eventId}`
  - **Expectation**: HTTP `200 OK` hoặc `204 No Content`.
  - **Database Verify**: Sự kiện chuyển trạng thái `deletedAt = NOW()`. Toàn bộ thông báo lịch trình hàng đợi liên kết với sự kiện này (`tbl_event_notifications` có trạng thái `pending`) bắt buộc phải bị xóa cứng (`hard delete`) để tránh lỗi gửi thông báo ma sau khi sự kiện đã bị xóa.

#### User Story 6: Quản trị viên Xóa mềm người dùng
* **Scenario 6.1: Admin xóa mềm người dùng và làm sạch thông tin (Happy Path)**
  - **API**: `DELETE /api/v1/users/{userId}`
  - **Headers**: Role = `SUPER_ADMIN`
  - **Expectation**: HTTP `200 OK`.
  - **Database Verify**: 
    1. Trạng thái người dùng chuyển thành `deletedAt = NOW()`.
    2. Toàn bộ `RefreshToken` và `DeviceToken` của người dùng này bị thu hồi/xóa sạch.
    3. Tài khoản liên kết mạng xã hội (`OAuthProvider`) và cấu hình 2FA (`UserTotpSecret`, `TotpBackupCode`) bị xóa bỏ hoàn toàn khỏi DB để cho phép địa chỉ email đó đăng ký tài khoản mới sau này.

---

## 6. Tích hợp Webhook & Hàng đợi Job (Webhooks & Background Jobs)

#### User Story 7: Idempotency & Gửi Webhook
* **Scenario 7.1: Gửi lại webhook bị lỗi (Retry Queue & Concurrency)**
  - **Workflow Step**:
    1. Kích hoạt một hành động gửi webhook (ví dụ: tạo người dùng).
    2. Server đích của đối tác trả về lỗi HTTP 500.
    3. Hệ thống ghi log trạng thái gửi lỗi (`status = failed`).
    4. Worker trong hàng đợi `BullMQ` chạy tiến trình retry sau 5 phút: Xác nhận sự kiện được gửi lại thành công nếu server đối tác đã hoạt động trở lại.
