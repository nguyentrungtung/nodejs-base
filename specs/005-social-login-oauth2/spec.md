# Feature Specification: Social Login (Google & Facebook)

**Feature Branch**: `005-social-login-oauth2`

**Created**: 2026-06-25

**Status**: Draft

## Overview

Người dùng có thể đăng nhập vào hệ thống bằng tài khoản Google hoặc Facebook, ngoài phương thức đăng nhập bằng email/mật khẩu truyền thống. Admin quản trị có thể bật/tắt từng nhà cung cấp và cấu hình thông tin kết nối (Client ID, Client Secret) ngay trong giao diện Cài đặt — không cần chỉnh sửa file cấu hình hay khởi động lại hệ thống.

---

## User Scenarios & Testing

### User Story 1 — Đăng nhập bằng Google (Priority: P1)

Người dùng chưa hoặc đã có tài khoản muốn vào hệ thống nhanh bằng tài khoản Google mà không cần nhớ mật khẩu riêng.

**Why this priority**: Đây là luồng giá trị cốt lõi — loại bỏ rào cản tạo tài khoản, giảm tỷ lệ bỏ cuộc khi đăng nhập lần đầu.

**Independent Test**: Có thể test độc lập bằng cách nhấn "Tiếp tục với Google" trên trang Login và hoàn tất xác thực — hệ thống phải trả về phiên đăng nhập hợp lệ.

**Acceptance Scenarios**:

1. **Given** người dùng chưa đăng nhập, **When** nhấn "Tiếp tục với Google" và chọn tài khoản Google hợp lệ, **Then** được chuyển về trang Dashboard với phiên đăng nhập hoạt động bình thường.
2. **Given** người dùng Google chưa có tài khoản trong hệ thống, **When** đăng nhập lần đầu qua Google, **Then** hệ thống tự động tạo tài khoản mới với thông tin lấy từ Google (email, họ tên, ảnh đại diện).
3. **Given** người dùng đã có tài khoản email/mật khẩu với cùng địa chỉ email, **When** đăng nhập qua Google, **Then** được liên kết vào tài khoản hiện có và đăng nhập thành công (không tạo tài khoản trùng).
4. **Given** Admin đã tắt tính năng "Đăng nhập bằng Google" trong Cài đặt, **When** người dùng mở trang Login, **Then** nút "Tiếp tục với Google" không hiển thị.
5. **Given** người dùng nhấn "Tiếp tục với Google" nhưng đóng cửa sổ xác thực giữa chừng, **Then** được giữ nguyên trên trang Login và thấy thông báo lỗi rõ ràng.

---

### User Story 2 — Đăng nhập bằng Facebook (Priority: P2)

Người dùng muốn vào hệ thống bằng tài khoản Facebook.

**Why this priority**: Cùng mức độ giá trị với Google nhưng phụ thuộc vào việc Admin cấp phép Facebook App — đặt P2 để có thể deploy Google trước.

**Independent Test**: Test độc lập bằng cách nhấn "Tiếp tục với Facebook" — không phụ thuộc vào Google đã hoạt động hay chưa.

**Acceptance Scenarios**:

1. **Given** người dùng chưa đăng nhập, **When** nhấn "Tiếp tục với Facebook" và xác nhận quyền truy cập, **Then** được đăng nhập thành công và chuyển về Dashboard.
2. **Given** tài khoản Facebook không cung cấp địa chỉ email (người dùng từ chối), **Then** đăng nhập thất bại với thông báo yêu cầu cấp quyền email.
3. **Given** Admin đã tắt tính năng "Đăng nhập bằng Facebook", **When** người dùng mở trang Login, **Then** nút Facebook không hiển thị.

---

### User Story 3 — Admin cấu hình OAuth trong Cài đặt (Priority: P1)

Admin quản trị có thể bật/tắt từng nhà cung cấp OAuth và nhập thông tin kết nối (Client ID, Client Secret) qua giao diện Cài đặt hệ thống.

**Why this priority**: Không có cấu hình hợp lệ thì tính năng đăng nhập mạng xã hội không hoạt động — đây là điều kiện tiên quyết.

**Independent Test**: Admin vào Settings > Xác thực mạng xã hội → điền thông tin → lưu → nút đăng nhập xã hội xuất hiện trên trang Login ngay lập tức (không cần restart).

**Acceptance Scenarios**:

1. **Given** Admin vào trang Cài đặt > Xác thực mạng xã hội, **When** điền Google Client ID & Client Secret hợp lệ và bật toggle "Google", **Then** nút "Tiếp tục với Google" xuất hiện trên trang Login.
2. **Given** Admin đã cấu hình Google, **When** xóa Client ID và lưu, **Then** nút Google biến mất khỏi trang Login và đăng nhập Google không hoạt động.
3. **Given** Admin lưu cài đặt, **When** người dùng mở trang Login trong cùng thời điểm, **Then** trạng thái hiển thị nút cập nhật trong vòng 60 giây — không cần tải lại trang thủ công.
4. **Given** Admin nhập Client Secret, **When** xem lại trang Cài đặt, **Then** giá trị Client Secret được hiển thị dưới dạng ẩn (masked) — chỉ có thể ghi đè, không đọc được.

---

### Edge Cases

- Người dùng cố tình sửa URL callback để bypass CSRF → hệ thống từ chối và ghi log cảnh báo.
- Hai người dùng đăng nhập Google cùng lúc với cùng tài khoản Google → chỉ tạo một bản ghi người dùng (không trùng lặp).
- Tài khoản Google bị người dùng thu hồi quyền sau khi đã đăng nhập → phiên hiện tại vẫn hợp lệ cho đến khi hết hạn; lần đăng nhập tiếp theo thất bại với thông báo rõ ràng.
- Admin nhập Client ID/Secret sai → khi người dùng thử đăng nhập, thấy thông báo lỗi chung (không lộ chi tiết kỹ thuật); Admin thấy hướng dẫn kiểm tra cấu hình.
- Người dùng đã bị khóa tài khoản (status=banned) thử đăng nhập qua OAuth → bị từ chối với thông báo tương tự đăng nhập thường.

---

## Requirements

### Functional Requirements

- **FR-001**: Trang đăng nhập PHẢI hiển thị nút "Tiếp tục với Google" khi Admin đã bật và cấu hình Google OAuth trong Cài đặt.
- **FR-002**: Trang đăng nhập PHẢI hiển thị nút "Tiếp tục với Facebook" khi Admin đã bật và cấu hình Facebook OAuth trong Cài đặt.
- **FR-003**: Khi người dùng đăng nhập lần đầu qua mạng xã hội, hệ thống PHẢI tự động tạo tài khoản mới với thông tin lấy từ nhà cung cấp (email, họ tên, ảnh đại diện).
- **FR-004**: Khi email đăng nhập mạng xã hội trùng với tài khoản hiện có, hệ thống PHẢI liên kết vào tài khoản đó thay vì tạo bản ghi mới.
- **FR-005**: Sau khi xác thực mạng xã hội thành công, hệ thống PHẢI cấp phiên đăng nhập có giá trị tương đương đăng nhập email/mật khẩu (access token + refresh token).
- **FR-006**: Hệ thống PHẢI bảo vệ luồng OAuth khỏi tấn công CSRF bằng cơ chế state token.
- **FR-007**: Trang Cài đặt PHẢI có mục "Xác thực mạng xã hội" cho phép Admin bật/tắt từng nhà cung cấp và nhập Client ID, Client Secret.
- **FR-008**: Thay đổi cấu hình OAuth trong Cài đặt PHẢI có hiệu lực trong vòng 60 giây mà không cần khởi động lại hệ thống.
- **FR-009**: Client Secret PHẢI được lưu trữ và hiển thị dưới dạng ẩn — không thể đọc lại sau khi lưu, chỉ có thể ghi đè.
- **FR-010**: Tài khoản bị khóa (banned/suspended) PHẢI bị từ chối ngay cả khi đăng nhập qua OAuth.
- **FR-011**: Khi nhà cung cấp OAuth bị tắt, tất cả các điểm cuối API liên quan PHẢI trả về lỗi thích hợp thay vì chuyển hướng đến nhà cung cấp.

### Key Entities

- **OAuthAccount**: Liên kết giữa tài khoản người dùng hệ thống và tài khoản mạng xã hội (provider: google/facebook, providerUserId, linkedAt). Một người dùng có thể có nhiều OAuthAccount.
- **Setting (mở rộng)**: Thêm các key cấu hình OAuth: `oauth.google.enabled`, `oauth.google.client_id`, `oauth.google.client_secret`, `oauth.facebook.enabled`, `oauth.facebook.app_id`, `oauth.facebook.app_secret`.

---

## Success Criteria

- **SC-001**: Người dùng mới hoàn thành đăng nhập lần đầu qua Google hoặc Facebook trong vòng 30 giây (kể từ khi nhấn nút đến khi vào Dashboard).
- **SC-002**: Không xảy ra tạo tài khoản trùng lặp khi cùng email đăng nhập từ nhiều nhà cung cấp khác nhau.
- **SC-003**: Admin có thể bật/tắt nhà cung cấp OAuth và thấy thay đổi phản ánh trên trang Login trong vòng 60 giây.
- **SC-004**: 100% các luồng CSRF được phát hiện và chặn — không có lần nào thành công.
- **SC-005**: Thông tin Client Secret không bao giờ xuất hiện dưới dạng văn bản thuần trong giao diện hoặc phản hồi API.

---

## Assumptions

- Hệ thống đã có module auth với đăng nhập email/mật khẩu; OAuth là phương thức bổ sung — không thay thế.
- Backend đã có infrastructure cho OAuth (routes, Passport.js strategies) — phần còn thiếu là: seed settings, dynamic config từ DB, frontend login buttons, trang callback, và Settings UI.
- Đăng ký tài khoản thuần (register form) vẫn được giữ nguyên — người dùng có thể chọn đăng nhập bằng email hoặc mạng xã hội.
- Tài khoản tạo qua OAuth không có mật khẩu — người dùng có thể đặt mật khẩu sau nếu muốn (ngoài scope tính năng này).
- Ứng dụng Facebook/Google App phải được người dùng tự tạo tại Google Cloud Console và Facebook Developers — hệ thống không cung cấp App mặc định.
- Scope yêu cầu từ Google: `profile` + `email`. Scope từ Facebook: `email` + `public_profile`.
- Trang callback frontend (`/auth/callback`) nhận access token qua URL query parameter và lưu vào bộ nhớ phiên.
