# Feature Specification: Enterprise SaaS Frontend UI

**Feature Branch**: `002-frontend-ui-design`

**Created**: 2026-06-19

**Status**: Draft

**Input**: User description: "Design mẫu Enterprise SaaS Foundation Shell — giao diện người dùng cho spec 001-nodejs-modular-base gồm các màn hình: Login/Register, Dashboard, User Management, Role Management, System Settings, Notification Preferences. Hỗ trợ Light/Dark mode và tiếng Việt."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Đăng nhập & Đăng ký (Priority: P1)

Người dùng chưa có tài khoản hoặc đã có tài khoản mở trình duyệt, thấy màn hình đăng nhập/đăng ký với tab chuyển đổi. Có thể đăng nhập bằng email/mật khẩu hoặc qua Google / Facebook. Nếu quên mật khẩu, có link reset ngay trên form.

**Why this priority**: Đây là cổng vào duy nhất của hệ thống — không có màn hình này thì không có gì hoạt động được.

**Independent Test**: Mở `/login`, nhập email + password hợp lệ → vào Dashboard. Bấm tab "Đăng ký" → điền thông tin → tạo tài khoản → nhận email xác thực. Bấm "Tiếp tục với Google" → flow OAuth → vào Dashboard.

**Acceptance Scenarios**:

1. **Given** người dùng chưa đăng nhập, **When** truy cập bất kỳ URL nào, **Then** bị redirect về trang login.
2. **Given** form login, **When** nhập sai mật khẩu, **Then** hiển thị thông báo lỗi rõ ràng dưới form, không reload trang.
3. **Given** tab "Đăng nhập", **When** bấm "Quên mật khẩu?", **Then** hiển thị form nhập email để gửi link reset.
4. **Given** form login, **When** bấm "Tiếp tục với Google", **Then** mở Google consent screen; sau consent → vào Dashboard.
5. **Given** tab "Đăng ký", **When** điền đầy đủ thông tin hợp lệ và submit, **Then** tài khoản được tạo và có thông báo kiểm tra email.
6. **Given** ô mật khẩu, **When** bấm icon toggle, **Then** hiển thị/ẩn nội dung mật khẩu.

---

### User Story 2 — Quản lý người dùng (Priority: P1)

Admin xem danh sách tất cả người dùng trong hệ thống, tìm kiếm/lọc, tạo người dùng mới với temporary password, chỉnh sửa thông tin và trạng thái tài khoản, gửi link reset mật khẩu.

**Why this priority**: Quản lý user là nghiệp vụ cốt lõi của admin — không có màn hình này thì admin không vận hành được hệ thống.

**Independent Test**: Đăng nhập với quyền admin → vào `/users` → danh sách hiển thị đúng → bấm "+ Tạo mới" → điền form → user được tạo xuất hiện trong danh sách. Bấm vào user → edit → thay đổi role → lưu → role mới hiển thị.

**Acceptance Scenarios**:

1. **Given** trang Users, **When** tải, **Then** hiển thị bảng dữ liệu có cột: STT, Tên, Email, Role, Trạng thái, và cột hành động.
2. **Given** ô tìm kiếm, **When** nhập tên hoặc email, **Then** danh sách lọc realtime hoặc sau khi submit.
3. **Given** form Create User, **When** điền đủ Họ tên + Email + Username + Temporary Password + Role + Active Status, **Then** user được tạo.
4. **Given** form Edit User, **When** admin gửi "Send Reset Link", **Then** hệ thống gửi email reset mật khẩu đến user đó.
5. **Given** form Edit User, **When** tắt "Account Status", **Then** user không thể đăng nhập nữa.
6. **Given** trang Users, **When** bấm icon xem (eye) trên một row, **Then** mở trang chi tiết / edit user đó.

---

### User Story 3 — Quản lý vai trò & phân quyền (Priority: P2)

Admin tạo và quản lý các vai trò (roles), gán danh sách quyền cụ thể cho từng role, sau đó gán role cho người dùng.

**Why this priority**: RBAC là bước tiếp theo sau khi user management hoạt động; cần có role mới cấu hình được quyền truy cập.

**Independent Test**: Vào `/roles` → tạo role mới → gán permissions → vào `/users` → gán role vừa tạo cho một user → user đó thấy đúng quyền.

**Acceptance Scenarios**:

1. **Given** trang Roles, **When** tải, **Then** hiển thị danh sách roles với tên, số permission, trạng thái hệ thống (system role không xóa được).
2. **Given** form tạo/sửa Role, **When** mở, **Then** hiển thị danh sách checkbox/toggle cho từng permission nhóm theo module.
3. **Given** role là system role (SUPER_ADMIN, ADMIN, USER), **When** admin cố xóa, **Then** nút xóa bị vô hiệu hoặc hiện cảnh báo từ chối.

---

### User Story 4 — Cài đặt hệ thống (Priority: P2)

Admin vào trang Settings, chỉnh sửa cấu hình chung (tên site, logo thương hiệu, maintenance mode), cấu hình email SMTP ra, cấu hình ngôn ngữ, bảo mật, và tùy chọn thông báo theo kênh (email, push...).

**Why this priority**: Settings ảnh hưởng đến toàn bộ platform; cần nhưng không phải MVP đầu tiên.

**Independent Test**: Vào `/settings/system` → đổi Site Name → Save → tên mới xuất hiện ở top nav. Vào `/settings/email` → điền SMTP Server + Port + credentials → bấm "Test Connection" → toast thành công → bấm "Save Changes" → reload → thông tin vẫn giữ nguyên. Vào `/settings/notifications` → bật/tắt kênh email cho System Errors → lưu tự động → reload lại vẫn giữ trạng thái.

**Acceptance Scenarios**:

1. **Given** trang System Settings, **When** tải, **Then** hiển thị menu con: General, Localization, Security, Maintenance.
2. **Given** section General, **When** điền Site Name mới và bấm "Save Configuration", **Then** tên mới được lưu và phản ánh ở header.
3. **Given** section General, **When** upload Brand Logo đúng định dạng (SVG/PNG/JPG/GIF ≤ 800×400px), **Then** logo preview hiển thị và có nút "Remove".
4. **Given** Maintenance Mode toggle, **When** bật, **Then** có xác nhận trước khi áp dụng; người dùng thường bị chặn, admin vẫn vào được.
5. **Given** trang Notification Preferences, **When** tải, **Then** các nhóm thông báo (System Events, User Activity) hiển thị với toggle riêng cho từng kênh.
6. **Given** bất kỳ toggle notification nào, **When** bật/tắt, **Then** lưu tự động, không cần bấm "Save".
7. **Given** trang Email Configuration (`/settings/email`), **When** tải, **Then** hiển thị form SMTP với các field: Connection Method, SMTP Server, Port, Security, Username, Password (có toggle ẩn/hiện), From Email Address.
8. **Given** form Email Configuration đã điền đủ thông tin, **When** bấm "Test Connection", **Then** hệ thống thử kết nối SMTP và hiển thị toast thành công kèm latency hoặc toast lỗi với mô tả cụ thể.
9. **Given** form Email Configuration, **When** bấm "Save Changes", **Then** tất cả các cài đặt SMTP được lưu; reload trang vẫn giữ giá trị đã nhập.

---

### User Story 5 — Light/Dark mode & Giao diện thích ứng (Priority: P3)

Người dùng có thể chuyển đổi giữa chế độ sáng (Light) và tối (Dark) bằng icon ở góc trên bên phải. Lựa chọn được ghi nhớ qua các lần sử dụng tiếp theo.

**Why this priority**: Đây là tính năng tiện ích, không ảnh hưởng nghiệp vụ nhưng nằm rõ trong design mockups.

**Independent Test**: Bấm icon mặt trời/mặt trăng → toàn bộ giao diện chuyển theme → reload lại trang → theme được giữ nguyên.

**Acceptance Scenarios**:

1. **Given** bất kỳ trang nào, **When** bấm icon toggle theme, **Then** toàn bộ màu sắc chuyển sang Light hoặc Dark mode ngay lập tức, không bị flash.
2. **Given** người dùng đã chọn Dark mode, **When** reload hoặc mở tab mới, **Then** Dark mode vẫn được áp dụng.
3. **Given** hệ điều hành đang dùng Dark mode, **When** người dùng lần đầu vào app, **Then** app tự động áp dụng Dark mode theo OS.

---

### User Story 6 — Quản lý đa phương tiện / Media Library (Priority: P2)

Admin và content editor quản lý toàn bộ thư viện file của hệ thống: upload hình ảnh và tài liệu (Excel, Word, PPTX, PDF, TXT), tổ chức theo thư mục, xem trước, đổi tên, di chuyển, và xóa. Giao diện giống CMS media library (WordPress Media, Cloudinary UI).

**Why this priority**: File storage là hạ tầng dùng chung cho logo, avatar, tài liệu đính kèm — cần một nơi quản lý tập trung để admin vận hành.

**Independent Test**: Đăng nhập admin → vào `/media` → tạo thư mục "Ảnh marketing" → upload 2 ảnh PNG + 1 file Excel → xem preview ảnh → đổi tên file Excel → xóa 1 ảnh → xóa thư mục rỗng.

**Acceptance Scenarios**:

1. **Given** trang Media Library, **When** tải, **Then** sidebar trái hiển thị cây thư mục, vùng chính hiển thị grid file với filter Tất cả / Hình ảnh / Tài liệu.
2. **Given** nút "+ Upload" hoặc kéo thả file, **When** file hợp lệ được chọn, **Then** progress bar xuất hiện; sau khi hoàn thành file xuất hiện ngay trong grid của thư mục hiện tại.
3. **Given** file sai loại (ví dụ .exe) hoặc quá 10MB, **When** upload, **Then** hiển thị lỗi rõ ràng, không tạo record.
4. **Given** nút "+ Thư mục mới", **When** bấm và nhập tên, **Then** folder được tạo và xuất hiện trong sidebar cây thư mục.
5. **Given** một file trong grid, **When** click thumbnail/icon, **Then** modal preview mở: ảnh hiển thị inline; tài liệu hiển thị metadata + nút "Tải xuống".
6. **Given** context menu 3-dot của file, **When** chọn "Đổi tên", **Then** inline input với tên cũ được pre-fill; sau Enter/blur tên được cập nhật.
7. **Given** context menu 3-dot của file, **When** chọn "Di chuyển", **Then** modal chọn thư mục đích xuất hiện; sau confirm file được di chuyển và biến mất khỏi grid hiện tại.
8. **Given** context menu 3-dot của file hoặc folder, **When** chọn "Xóa", **Then** ConfirmDialog xuất hiện; sau confirm item bị xóa.
9. **Given** folder có file bên trong, **When** admin chọn xóa folder, **Then** dialog cảnh báo "Thư mục chứa X file, xóa hết?" — confirm xóa cascade hoặc hủy.
10. **Given** ô tìm kiếm, **When** nhập tên, **Then** grid filter theo tên file realtime (debounce 300ms).
11. **Given** toggle Grid/List, **When** bấm, **Then** chuyển giữa grid thumbnail và table list; trạng thái lưu vào localStorage.
12. **Given** breadcrumb trong toolbar, **When** click thư mục cha, **Then** navigate lên thư mục đó và cập nhật grid.

---

### Edge Cases

- Khi session hết hạn giữa chừng (token expire), **Then** redirect về login, không mất dữ liệu đang điền trong form.
- Khi upload logo vượt quá 800×400px hoặc sai định dạng, **Then** hiển thị lỗi validation rõ ràng ngay trên form.
- Khi danh sách user/roles rỗng (chưa có dữ liệu), **Then** hiển thị empty state có hướng dẫn tạo mới, không để trống trang.
- Khi mạng chậm/mất kết nối trong lúc submit form, **Then** nút submit disable + hiển thị loading, sau đó hiện lỗi rõ ràng nếu thất bại.
- Khi người dùng không có quyền vào một route, **Then** redirect về trang 403 với thông báo giải thích.
- Khi upload nhiều file cùng lúc có 1 file lỗi, **Then** các file còn lại vẫn tiếp tục upload; file lỗi hiển thị trạng thái error riêng.
- Khi xóa folder có file bên trong, **Then** phải confirm rõ số lượng file sẽ bị xóa cùng.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Shell & Navigation

- **FR-UI-001**: Giao diện PHẢI có hai layout chính: (1) **Admin Shell** — sidebar cố định bên trái với logo, nav items (Dashboard, Users, Roles, Settings), thông tin user đăng nhập ở dưới cùng; (2) **Authenticated App Shell** — top navigation bar với dropdown menus theo module nghiệp vụ.
- **FR-UI-002**: Header PHẢI có: icon thông báo với badge số lượng chưa đọc, icon theme toggle (Light/Dark), avatar người dùng với dropdown (Profile, Logout).
- **FR-UI-003**: Tất cả các trang có nội dung sâu hơn level 1 PHẢI hiển thị breadcrumb navigation.
- **FR-UI-004**: Navigation items PHẢI bị ẩn hoặc vô hiệu nếu người dùng không có quyền truy cập module đó.

#### Trang Đăng nhập / Đăng ký

- **FR-UI-005**: Trang auth PHẢI có card trung tâm với tab "Đăng nhập" và "Đăng ký" chuyển đổi linh hoạt.
- **FR-UI-006**: Form đăng nhập PHẢI có: trường Email (có icon), trường Mật khẩu (có icon toggle hiện/ẩn), link "Quên mật khẩu?", checkbox "Ghi nhớ đăng nhập", nút "Đăng nhập" primary.
- **FR-UI-007**: Form đăng nhập PHẢI có phần "Hoặc đăng nhập bằng" với nút "Tiếp tục với Google" (outline) và "Tiếp tục với Facebook" (blue solid).
- **FR-UI-008**: Lỗi validation PHẢI hiển thị inline dưới field, không dùng alert/popup.

#### Quản lý người dùng

- **FR-UI-009**: Trang Users PHẢI hiển thị bảng dữ liệu với search bar, nút Filter, nút "+ Tạo mới", pagination ("Hiển thị N" dropdown + "Trên tổng X" label + page controls).
- **FR-UI-010**: Mỗi row trong bảng PHẢI có: icon xem (eye), icon menu mở rộng (three-dot) với các action contextual.
- **FR-UI-011**: Form Tạo người dùng mới PHẢI có các nhóm: Personal Information (Họ tên, Email), Account Details (Username, Temporary Password với ghi chú "User sẽ đổi lúc đăng nhập lần đầu"), Access & Permissions (System Role dropdown, Active Status toggle).
- **FR-UI-012**: Form Chỉnh sửa người dùng PHẢI hiển thị avatar người dùng, thông tin cơ bản (email là read-only nếu được quản lý ngoài), phần Security với nút "Send Reset Link".

#### Quản lý vai trò

- **FR-UI-013**: Trang Roles PHẢI hiển thị danh sách với phân biệt rõ system roles (không xóa được) và custom roles.
- **FR-UI-014**: Form quản lý permissions PHẢI nhóm permissions theo module và hiển thị dạng checkbox hoặc toggle.

#### Cài đặt hệ thống

- **FR-UI-015**: Trang System Settings (`/settings/system`) PHẢI có layout 2 cột: (1) cột trái 240px — card nav dọc có icon (General `Settings2`, Localization `Globe`, Security `ShieldCheck`, Maintenance `Wrench`) với highlight xanh khi active; (2) cột phải — content panel thay đổi theo nav item đang chọn mà KHÔNG reload trang (state-based switching).
- **FR-UI-016**: Section General PHẢI có: Site Name input, Brand Logo upload với preview, Maintenance Mode toggle.
- **FR-UI-017**: Trang Notification Preferences PHẢI có menu con: Profile Details, Security & Passwords, Notifications, API Integrations — với toggle riêng cho từng kênh (Email, Push, SMS, In-app) theo từng loại sự kiện.
- **FR-UI-018**: Notification toggles PHẢI auto-save, không cần nút "Save" riêng.
- **FR-UI-034**: Trang Settings PHẢI có tab "Email" trong SettingsSubNav (cùng cấp General, Localization, Security, Maintenance) — dẫn đến route `/settings/email`; tab phải được guard bằng permission `settings.manage`.
- **FR-UI-035**: Tab Email Configuration PHẢI hiển thị form SMTP với các field sau: (1) Connection Method `<Select>` (options: SMTP, SendGrid API, Mailgun API, AWS SES); (2) SMTP Server `<Input>` kèm helper text "The hostname or IP address of your SMTP server"; (3) Port `<Input type="number">` và Security `<Select>` (TLS Recommended / SSL / None) nằm cùng hàng; (4) Username `<Input>` và Password `<Input type="password">` với icon toggle hiện/ẩn nằm cùng hàng; (5) 'From' Email Address `<Input>` kèm helper text "Default address used when sending system emails".
- **FR-UI-036**: Form Email Configuration PHẢI có hai nút hành động: "Test Connection" (outline, icon refresh) gọi backend kiểm tra kết nối SMTP và hiển thị toast kết quả thành công kèm latency ms hoặc toast lỗi mô tả rõ nguyên nhân; "Save Changes" (primary) lưu tất cả setting keys về group `email` qua `PATCH /api/v1/settings/:key`; cả hai nút PHẢI có loading state khi đang xử lý.
- **FR-UI-037**: Panel Localization Settings PHẢI có: (1) hàng 1 — Default Language dropdown (English/Tiếng Anh, Vietnamese/Tiếng Việt, French/Tiếng Pháp) + Timezone searchable input (ví dụ "(UTC+07:00) Bangkok, Hanoi, Jakarta"); (2) hàng 2 — Date Format dropdown (DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD) + Currency dropdown (USD, VND, EUR); (3) section "Multi-language Support" — toggle "Enable Vietnamese" (key `localization.lang_vi`) + toggle "Enable French" (key `localization.lang_fr`) với auto-save debounce 500ms; (4) footer — "Discard Changes" (outline) reset form về giá trị gốc + "Save Localization" (primary) lưu tất cả localization keys.

#### Theme & Accessibility

- **FR-UI-019**: Toàn bộ giao diện PHẢI hỗ trợ Light mode và Dark mode, chuyển đổi mượt không flash.
- **FR-UI-020**: Theme đã chọn PHẢI được ghi nhớ qua session (localStorage hoặc user preference từ server).
- **FR-UI-021**: Giao diện PHẢI responsive — hoạt động tốt trên desktop (≥1280px), tablet (768–1279px). Mobile (< 768px) là out of scope cho v1.

#### Quản lý đa phương tiện

- **FR-UI-022**: Trang Media Library (`/media`) PHẢI có layout 2 cột: sidebar trái (cây thư mục, cố định 240px) + vùng chính (toolbar + grid hoặc list file).
- **FR-UI-023**: Sidebar PHẢI hiển thị cây thư mục phân cấp có thể expand/collapse; root node là "Tất cả file"; mỗi node hiển thị tên thư mục và số lượng file; node có sub-folder PHẢI hiển thị mũi tên mở rộng (▶/▼); click node để expand và load children lazily.
- **FR-UI-024**: Toolbar PHẢI có: nút "+ Upload", nút "+ Thư mục mới", search input, filter loại file (Tất cả / Hình ảnh / Tài liệu), toggle Grid/List.
- **FR-UI-025**: Upload PHẢI hỗ trợ: kéo thả file vào drop zone toàn trang, click chọn file qua browser picker, multi-file upload đồng thời (tối đa 10 file/lần), progress bar per file, toast lỗi nếu file sai loại hoặc vượt 10MB.
- **FR-UI-026**: Grid view PHẢI hiển thị: thumbnail cho ảnh (JPEG/PNG/GIF/WEBP/SVG), icon màu theo loại cho tài liệu (xanh lá=Excel, xanh dương=Word/PPTX, đỏ=PDF, xám=TXT); tên file truncate 2 dòng; badge kích thước file ở góc.
- **FR-UI-027**: List view PHẢI hiển thị bảng với cột: Icon/loại, Tên file, Kích thước, Ngày upload, Người upload, Actions (3-dot menu).
- **FR-UI-028**: Mỗi file PHẢI có context menu (3-dot): Xem trước, Đổi tên, Di chuyển, Sao chép link, Xóa.
- **FR-UI-029**: Mỗi folder PHẢI có context menu: Đổi tên, Tạo thư mục con, Xóa — khi folder có file hoặc sub-folder thì confirm cascade delete với số lượng item; "Tạo thư mục con" PHẢI bị disabled (tooltip "Đã đạt giới hạn X cấp") khi depth của folder đó đã bằng `FOLDER_MAX_DEPTH`.
- **FR-UI-030**: File preview modal PHẢI: hiển thị ảnh inline (max-h 80vh) cho image types; hiển thị metadata (tên, loại, kích thước, ngày tạo, uploader) + nút "Tải xuống" cho tất cả loại file.
- **FR-UI-031**: Rename PHẢI validate: không rỗng, không chứa `/\:*?"<>|`, tối đa 255 ký tự; hiển thị lỗi inline.
- **FR-UI-032**: Breadcrumb trong toolbar PHẢI reflect đường dẫn thư mục hiện tại (e.g. Tất cả / Marketing / Ảnh sản phẩm); click để navigate lên.
- **FR-UI-033**: Mọi action (upload, rename, delete, create-folder) PHẢI được guard bằng permission — `storage.upload` để upload, `storage.manage` để rename/delete/create-folder.
- **FR-UI-038**: Cây thư mục PHẢI hỗ trợ phân cấp nhiều cấp (nested hierarchy) — children được lazy-load khi user expand node; `FolderNode` PHẢI có trường `hasChildren: boolean` để render mũi tên expand mà không cần prefetch.
- **FR-UI-039**: Độ sâu tối đa của cây thư mục PHẢI được giới hạn bởi biến môi trường `FOLDER_MAX_DEPTH` (default `10`); backend PHẢI trả `400 Bad Request` khi tạo folder vượt giới hạn; frontend PHẢI disable nút tạo sub-folder và hiển thị tooltip giải thích.
- **FR-UI-040**: Khi xóa folder có sub-folder, backend PHẢI cascade soft-delete toàn bộ descendants và move tất cả file của descendants về root; dialog xác nhận PHẢI hiển thị số folder con + số file sẽ bị ảnh hưởng.
- **FR-UI-041**: Breadcrumb trong toolbar PHẢI dùng API `GET /api/v1/folders/:id/ancestors` để render đường dẫn đầy đủ (e.g. Tất cả / jhk / a / b); mỗi segment là link để navigate lên cấp đó.
- **FR-UI-042**: Trang Settings PHẢI có tab "Lưu trữ" (route `/settings/storage`) cho phép admin chọn và cấu hình storage provider (Local Storage, MinIO, S3, GCS placeholder) mà không cần restart backend.
- **FR-UI-043**: Form Storage Configuration PHẢI có: provider selector dạng radio card (4 lựa chọn); fields phụ thuộc provider — endpoint (chỉ MinIO), bucket + region + access key + secret key (MinIO và S3); field secret key PHẢI có toggle show/hide; GCS PHẢI hiển thị disabled với ghi chú "chưa hỗ trợ".
- **FR-UI-044**: Nút "Test Connection" PHẢI chỉ hiện khi provider ≠ local; gọi `POST /api/v1/settings/storage/test` với credentials hiện tại từ form; hiển thị toast kết quả thành công kèm latency (ms) hoặc toast lỗi mô tả nguyên nhân; nút PHẢI có loading state.
- **FR-UI-045**: Sau khi lưu, backend PHẢI dùng provider mới cho lần upload tiếp theo (không cần restart); adapter được cache tối đa 60 giây trong bộ nhớ, tự cập nhật khi setting thay đổi.
- **FR-UI-046**: Header PHẢI có icon chuông `<Bell>` nằm giữa ThemeToggle và avatar dropdown; khi có thông báo chưa đọc: hiển thị badge đỏ số lượng (tối đa "99+"), icon `animate-bounce` trong 4 giây khi nhận thông báo mới qua SSE.
- **FR-UI-047**: Click icon chuông MỞ dropdown panel (width 320px) gồm: header "Thông báo" + nút "Đánh dấu tất cả đã đọc"; danh sách tối đa 20 thông báo mới nhất (cuộn nếu nhiều hơn); empty state "Không có thông báo"; mỗi item chưa đọc có nền highlight + chấm tròn màu primary.
- **FR-UI-048**: Click vào item thông báo chưa đọc PHẢI gọi `PATCH /api/v1/notifications/:id/read` và cập nhật UI ngay lập tức; nút "Đánh dấu tất cả đã đọc" gọi `POST /api/v1/notifications/read-all`.
- **FR-UI-049**: Frontend PHẢI nhận thông báo real-time qua SSE (`GET /api/v1/notifications/stream`) sử dụng `fetch` với Authorization header; khi nhận event mới: invalidate TanStack Query cache notifications + trigger animation chuông; tự động reconnect sau 3 giây nếu mất kết nối.
- **FR-UI-050**: Backend SSE endpoint `GET /api/v1/notifications/stream` PHẢI: xác thực JWT qua Authorization header; duy trì kết nối bằng heartbeat `: ping` mỗi 25 giây; khi dispatch notification `inapp` → push `data: {id, type, title, body, createdAt}` đến client tương ứng ngay lập tức.
- **FR-UI-051**: Backend PHẢI có endpoint `GET /api/v1/notifications/unread-count` trả về `{ count: number }` với auth; frontend refetch mỗi 60 giây làm fallback cho SSE.

### Key Entities

- **Page/Screen**: Một màn hình giao diện hoàn chỉnh với URL riêng. Có layout (Admin Shell hoặc App Shell), breadcrumb, và nội dung chính.
- **Theme**: Chế độ hiển thị Light hoặc Dark. Được lưu theo user preference.
- **Form**: Tập hợp các input fields có validation, submit action, và trạng thái loading/error/success.
- **DataTable**: Bảng dữ liệu có search, filter, pagination, row actions. Hỗ trợ empty state.
- **Navigation Item**: Mục menu có thể active/inactive/hidden tùy theo quyền người dùng.
- **MediaFile**: File đã upload — có id, tên gốc, MIME type, kích thước, URL, thư mục chứa, người upload.
- **MediaFolder**: Thư mục tổ chức file — có id, tên, thư mục cha (nullable cho root-level), số lượng file, `hasChildren` flag (có sub-folder hay không). Hỗ trợ phân cấp tối đa `FOLDER_MAX_DEPTH` cấp.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Người dùng hoàn thành luồng đăng nhập (nhập thông tin → vào Dashboard) trong dưới 30 giây.
- **SC-002**: Người dùng tạo mới một user account trong dưới 2 phút từ lúc bấm "+ Tạo mới" đến lúc user xuất hiện trong danh sách.
- **SC-003**: Toàn bộ trang tải và tương tác được trong dưới 2 giây trên kết nối thông thường.
- **SC-004**: Chuyển đổi Light/Dark mode phản hồi ngay lập tức (dưới 200ms), không có flash trắng/đen.
- **SC-005**: 100% navigation items ẩn đúng theo quyền — không có trường hợp user thấy menu mà không có quyền vào.
- **SC-006**: Tất cả form hiển thị lỗi validation rõ ràng khi submit không hợp lệ — người dùng biết chính xác field nào sai và tại sao.
- **SC-007**: Upload file ≤10MB hoàn thành và xuất hiện trong grid trong dưới 5 giây trên kết nối thông thường.

---

## Assumptions

- Ngôn ngữ mặc định của giao diện là **tiếng Việt**; chuỗi i18n đã có sẵn từ spec 001 (en/vi locale files).
- Design system dựa trên **Enterprise SaaS Foundation Shell** mockups — màu primary là blue (#2563EB), typography sans-serif, spacing 4px grid.
- Component library đã được chọn từ spec 001 (shadcn/ui + Tailwind CSS) — spec này không override quyết định kỹ thuật đó.
- Mobile responsiveness (< 768px) là **out of scope** cho v1 — chỉ desktop và tablet.
- Người dùng của Admin Shell là admin/super-admin; người dùng của App Shell là end-user thông thường.
- Các mockup variant (full-width, clean-header, standardized-layout) trong thư mục design là các **lựa chọn layout** — team frontend chọn một variant nhất quán khi implement.
- Dark mode detection từ OS được áp dụng lần đầu; sau đó user preference override OS preference.
- Logo upload chấp nhận SVG, PNG, JPG, GIF — kích thước tối đa 800×400px (theo design mockup).
