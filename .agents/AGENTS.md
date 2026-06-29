# Frontend Development Rules

## Responsive Design Requirement
- **Mobile-First & Responsive:** Từ nay về sau, mọi giao diện Frontend (Layout, Components, Pages) được tạo ra hoặc chỉnh sửa ĐỀU BẮT BUỘC phải tuân thủ thiết kế Responsive (hoạt động tốt trên Mobile, Tablet, PC).
- **Sử dụng Tailwind CSS Breakpoints:** Bắt buộc sử dụng các classes responsive của Tailwind (như `sm:`, `md:`, `lg:`, `xl:`) để thay đổi bố cục (grid, flex), font size, padding/margin theo từng kích thước màn hình.
- **Form Layout:** Đối với các Form nhập liệu hoặc hiển thị chi tiết, mặc định trên Mobile sẽ hiển thị 1 cột dọc (`grid-cols-1` hoặc `flex-col`). Khi lên Tablet/PC mới sử dụng Layout nhiều cột (VD: `md:grid-cols-2`, `lg:grid-cols-3`).
- **Sidebar & Navigation:** Phải có cơ chế ẩn/hiện (Hamburger Menu, Drawer) khi ở trên màn hình nhỏ. Không được để các thành phần Navigation đè lên Nội dung trên giao diện Mobile.
- **Chống tràn dữ liệu:** Đảm bảo các Tables (Bảng dữ liệu) có class overflow (như `overflow-x-auto`) để cuộn ngang trên điện thoại mà không làm vỡ layout tổng.
