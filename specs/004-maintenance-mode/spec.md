# Feature Specification: Maintenance Mode

**Feature Branch**: `004-maintenance-mode`

**Created**: 2026-06-24

**Status**: Draft

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Quản trị viên bật/tắt chế độ bảo trì (Priority: P1)

Super Admin vào màn hình Cài đặt hệ thống, bật công tắc **Chế độ bảo trì** và lưu. Hệ thống ngay lập tức chặn tất cả tài khoản không có quyền bypass. Khi nâng cấp xong, Super Admin tắt công tắc — hệ thống trở lại hoạt động bình thường.

**Why this priority**: Đây là tính năng cốt lõi. Nếu không có khả năng bật/tắt, không có gì để kiểm tra ở các story còn lại.

**Independent Test**: Bật cờ bảo trì → gọi bất kỳ API nào bằng tài khoản Regular User → nhận phản hồi lỗi dịch vụ không khả dụng (503). Tắt cờ → gọi lại → nhận phản hồi bình thường.

**Acceptance Scenarios**:

1. **Given** Super Admin đang đăng nhập, **When** bật công tắc Bảo trì và lưu, **Then** trạng thái bảo trì được kích hoạt ngay lập tức, không cần khởi động lại hệ thống.
2. **Given** Bảo trì đang bật, **When** Super Admin tắt công tắc và lưu, **Then** hệ thống trở về hoạt động bình thường và Regular User có thể sử dụng ngay.
3. **Given** Super Admin đang đăng nhập khi bảo trì bật, **When** thực hiện bất kỳ thao tác nào, **Then** Super Admin KHÔNG bị chặn, mọi thao tác thực hiện bình thường.

---

### User Story 2 — Regular User bị chặn và xem trang bảo trì (Priority: P2)

Khi hệ thống đang bảo trì, Regular User truy cập bất kỳ trang nào đều được chuyển hướng tự động về trang thông báo bảo trì. Mọi hành động gửi lên Backend đều bị từ chối. Khi bảo trì kết thúc, người dùng tải lại trang và vào được hệ thống bình thường.

**Why this priority**: Bảo vệ toàn vẹn dữ liệu trong khi nâng cấp và trải nghiệm người dùng nhất quán.

**Independent Test**: Đăng nhập bằng tài khoản Regular User khi bảo trì đang bật → xác nhận được chuyển hướng về `/maintenance` → xác nhận không thể truy cập trang khác → tắt bảo trì → tải lại → vào được hệ thống.

**Acceptance Scenarios**:

1. **Given** Bảo trì đang bật và Regular User đang đăng nhập, **When** truy cập bất kỳ trang nào trong hệ thống, **Then** bị chuyển hướng về trang `/maintenance`.
2. **Given** Regular User đang xem trang `/maintenance`, **When** gửi bất kỳ yêu cầu API nào (ví dụ: xem danh sách user), **Then** nhận phản hồi lỗi dịch vụ không khả dụng.
3. **Given** Regular User chưa đăng nhập khi bảo trì bật, **When** truy cập trang đăng nhập, **Then** vẫn có thể xem trang đăng nhập bình thường (trang public không bị chặn).
4. **Given** Regular User đã bị chuyển về `/maintenance`, **When** Super Admin tắt bảo trì và User tải lại trang, **Then** User vào được hệ thống bình thường.

---

### User Story 3 — Trang bảo trì hiển thị thông báo rõ ràng (Priority: P3)

Trang `/maintenance` hiển thị thông báo bảo trì thân thiện, bao gồm tên hệ thống, trạng thái bảo trì, và tùy chọn hiển thị thông điệp tùy chỉnh (ví dụ: thời gian dự kiến hoàn thành). Trang này không có Header, Sidebar hay các thành phần điều hướng thông thường.

**Why this priority**: Trải nghiệm người dùng tốt ngay cả khi hệ thống không khả dụng. Thông báo rõ ràng giảm lo lắng của người dùng.

**Independent Test**: Bật bảo trì → truy cập `/maintenance` → xác nhận hiển thị đúng thông báo, không có điều hướng thông thường.

**Acceptance Scenarios**:

1. **Given** Trang `/maintenance` được hiển thị, **When** người dùng xem trang, **Then** thấy thông báo bảo trì rõ ràng bằng tiếng Việt, logo/tên hệ thống, và không có sidebar/menu điều hướng.
2. **Given** Super Admin đã cấu hình thông điệp bảo trì tùy chỉnh, **When** Regular User xem trang `/maintenance`, **Then** thấy thông điệp tùy chỉnh đó (ví dụ: "Hệ thống sẽ trở lại lúc 14:00").
3. **Given** Không có thông điệp tùy chỉnh, **When** Regular User xem trang `/maintenance`, **Then** hiển thị thông báo mặc định ngắn gọn và thân thiện.

---

### Edge Cases

- Điều gì xảy ra nếu Super Admin đang sử dụng hệ thống khi bị tắt quyền bypass? → Super Admin phải luôn có quyền bypass; việc thu hồi quyền này cần xác nhận đặc biệt.
- Điều gì xảy ra nếu hai Super Admin đồng thời bật/tắt bảo trì? → Trạng thái cuối cùng được lưu là trạng thái có hiệu lực (last-write-wins).
- Điều gì xảy ra với các yêu cầu đang xử lý khi bảo trì bật? → Các yêu cầu đã được nhận và đang xử lý hoàn tất bình thường; các yêu cầu mới bị từ chối.
- Điều gì xảy ra nếu Regular User đang có session và bảo trì bật giữa chừng? → Session vẫn hợp lệ nhưng bị chặn; khi bảo trì tắt, User tiếp tục mà không cần đăng nhập lại.
- Điều gì xảy ra khi truy cập trang `/maintenance` khi hệ thống không bảo trì? → Chuyển hướng về trang chủ hoặc hiển thị thông báo "Hệ thống đang hoạt động bình thường".
- API `/auth/login`, `/settings/public`, `/health` phải luôn khả dụng kể cả khi bảo trì bật.

---

## Requirements *(mandatory)*

### Functional Requirements

**Quản lý trạng thái bảo trì:**

- **FR-001**: Hệ thống PHẢI cung cấp cờ cấu hình bảo trì có thể bật/tắt bởi Super Admin mà không cần triển khai lại hoặc khởi động lại.
- **FR-002**: Thay đổi trạng thái bảo trì PHẢI có hiệu lực ngay lập tức với tất cả người dùng, không có độ trễ đáng kể.
- **FR-003**: Trạng thái bảo trì PHẢI được lưu trữ bền vững — khởi động lại hệ thống không được thay đổi trạng thái đã cấu hình.

**Kiểm soát truy cập (Backend):**

- **FR-004**: Hệ thống PHẢI từ chối tất cả yêu cầu API từ người dùng thông thường khi bảo trì đang bật, trả về mã lỗi dịch vụ không khả dụng có thể nhận biết được.
- **FR-005**: Hệ thống PHẢI cho phép tài khoản có quyền **bypass bảo trì** tiếp tục sử dụng toàn bộ chức năng trong khi bảo trì đang bật.
- **FR-006**: Các điểm cuối công khai (sức khỏe hệ thống, thông tin cài đặt công khai, đăng nhập) PHẢI luôn khả dụng bất kể trạng thái bảo trì.

**Giao diện người dùng (Frontend):**

- **FR-007**: Người dùng thông thường đang đăng nhập khi bảo trì bật PHẢI được chuyển hướng về trang thông báo bảo trì.
- **FR-008**: Người dùng thông thường PHẢI bị ngăn truy cập bất kỳ trang chức năng nào trong khi bảo trì bật.
- **FR-009**: Khi bảo trì tắt, người dùng thông thường PHẢI có thể tiếp tục sử dụng hệ thống bằng cách tải lại trang, không cần đăng nhập lại.
- **FR-010**: Super Admin PHẢI có thể bật/tắt bảo trì từ màn hình Cài đặt hệ thống bằng giao diện toggle/công tắc.

**Trang bảo trì:**

- **FR-011**: Trang bảo trì PHẢI hiển thị thông báo rõ ràng bằng tiếng Việt, không có menu điều hướng thông thường.
- **FR-012**: Trang bảo trì PHẢI hỗ trợ hiển thị thông điệp tùy chỉnh do Super Admin cấu hình (ví dụ: thời gian dự kiến hoàn thành).
- **FR-013**: Khi không có thông điệp tùy chỉnh, hệ thống PHẢI hiển thị thông báo mặc định thân thiện.
- **FR-014**: Truy cập trang `/maintenance` khi hệ thống không bảo trì PHẢI chuyển hướng về trang chủ.

### Key Entities

- **Maintenance Setting**: Cờ cấu hình hệ thống (`system.maintenance_mode: boolean`) — công khai để Frontend đọc mà không cần xác thực.
- **Maintenance Message**: Thông điệp bảo trì tùy chỉnh (`system.maintenance_message: string`) — tùy chọn, hiển thị trên trang bảo trì.
- **Bypass Permission** (`maintenance.bypass`): Quyền đặc biệt gán cho Super Admin, cho phép hoạt động bình thường trong khi bảo trì.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Super Admin bật/tắt bảo trì và thay đổi có hiệu lực với tất cả người dùng trong vòng dưới 5 giây, không cần thao tác kỹ thuật thêm.
- **SC-002**: 100% yêu cầu từ Regular User bị từ chối trong khi bảo trì bật; 0% yêu cầu từ Super Admin bị từ chối.
- **SC-003**: Regular User được chuyển hướng về trang bảo trì trong vòng 1 lần tải trang kể từ khi bảo trì bật.
- **SC-004**: Sau khi tắt bảo trì, Regular User vào lại hệ thống được mà không cần đăng nhập lại (chỉ cần tải lại trang).
- **SC-005**: Trang bảo trì tải thành công kể cả khi người dùng chưa đăng nhập (không yêu cầu xác thực).

---

## Assumptions

- Quyền `maintenance.bypass` đã được thêm vào hệ thống permission (seed đã có sẵn từ spec 003).
- Bảng `Setting` hiện tại đủ để lưu cờ bảo trì và thông điệp tùy chỉnh.
- Trạng thái bảo trì được kiểm tra khi có yêu cầu API đến (không dùng WebSocket push real-time để đẩy trạng thái về Frontend ngay lập tức); Frontend phát hiện qua interceptor khi nhận lỗi 503, hoặc qua polling `settings/public` định kỳ.
- Phạm vi chỉ gồm một loại thông điệp tùy chỉnh (`system.maintenance_message`); không hỗ trợ đa ngôn ngữ cho thông điệp này ở phiên bản đầu.
- Mobile app (nếu có) nằm ngoài phạm vi; chỉ áp dụng cho Web UI.
- Super Admin là người duy nhất có thể bật/tắt bảo trì; ADMIN thông thường không có quyền này.
