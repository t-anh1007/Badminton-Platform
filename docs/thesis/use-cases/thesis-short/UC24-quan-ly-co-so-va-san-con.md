---
type: use-case-spec-thesis
uc: UC24
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC24-quan-ly-co-so-va-san-con.md
updated: 2026-11-17
note: Khóa lịch theo ngày/khung giờ thuộc UC25 (Quản lý booking và lịch sân), không đặc tả ở đây.
---

# UC24 – Quản lý cơ sở và sân con

| Quản lý cơ sở và sân con | |
|---|---|
| Tiền điều kiện | Chủ sân đã đăng nhập, hồ sơ chủ sân đã được duyệt (UC23). |
| Hậu điều kiện | Cơ sở có sân con với giờ hoạt động và bảng giá, xuất hiện trong kết quả tìm kiếm để người chơi đặt sân. |
| Actor chính | Chủ sân |
| Actor phụ | Người chơi (nhận thông báo khi sân ngừng hoạt động) |

**Basic flow**

| Chủ sân | Hệ thống |
|---|---|
| 1. Mở mục quản lý cơ sở, bấm "Thêm cơ sở". | |
| 2. Nhập tên, chọn vị trí trên bản đồ, tỉnh/thành và tiện ích; có thể tải ảnh cơ sở. | |
| 3. Bấm "+ Thêm sân", đặt tên và tải 1–5 ảnh cho mỗi sân. | |
| 4. Thiết lập ngày mở cửa, giờ mở, giờ đóng, giá mỗi giờ và ngày bắt đầu áp dụng giá, dùng chung hoặc riêng cho từng sân. | |
| 5. Bấm "Tạo cơ sở". | |
| | 6. Kiểm tra hồ sơ chủ sân đã duyệt và các thông tin bắt buộc. |
| | 7. Tạo cơ sở. |
| | 8. Tạo từng sân con kèm giờ hoạt động, bảng giá và quy tắc đặt sân mặc định. |
| | 9. Báo đã tạo cơ sở và cấu hình hoàn chỉnh các sân con. |
| | 10. Đưa cơ sở vào kết quả tìm kiếm của người chơi. |

**Alternative flow**

- **Sau bước 10, chủ sân chỉnh giờ hoạt động hoặc bảng giá:**
  1. Chủ sân mở cơ sở, sửa giờ hoặc giá, bấm lưu.
  2. Hệ thống lưu thay đổi; lượt đặt sân đã có giữ nguyên giá lúc đặt.
- **Sau bước 10, chủ sân ngừng hoạt động sân hoặc cơ sở:**
  1. Chủ sân chọn "Ngừng nhận lịch đặt mới", "Đóng cửa từ ngày đã chọn" hoặc "Ngừng hoạt động ngay do sự cố" (bắt buộc nêu lý do).
  2. Hệ thống hiển thị số lịch bị hủy và số tiền dự kiến hoàn cho khách.
  3. Chủ sân xác nhận.
  4. Hệ thống hủy các lịch bị ảnh hưởng, hoàn 100% vào ví khách và gửi thông báo cho người chơi.
- **Sân đã ngừng hoạt động, chủ sân kích hoạt lại:**
  1. Chủ sân bấm kích hoạt lại khi các lịch bị ảnh hưởng đã được hủy xong.
  2. Hệ thống mở lại sân để nhận lịch đặt.

**Exception flow**

- **5. Chưa có sân con hoặc thiếu thông tin:**
  1. Hệ thống báo "Thêm ít nhất một sân con trước khi lưu cơ sở." hoặc báo trường còn thiếu, quay lại bước 2.
- **8. Lỗi khi cấu hình một sân con sau khi cơ sở đã tạo:**
  1. Hệ thống báo cơ sở đã được tạo nhưng cấu hình sân con chưa hoàn tất.
  2. Chủ sân mở cơ sở vừa tạo để bổ sung phần còn thiếu.
- **Chỉnh giờ làm lịch đã xác nhận nằm ngoài giờ mở:**
  1. Hệ thống không lưu, liệt kê các lịch bị vướng.
- **Lịch đặt thay đổi giữa lúc xem trước và lúc xác nhận ngừng hoạt động:**
  1. Hệ thống báo "Lịch đặt đã thay đổi. Vui lòng xem lại ảnh hưởng trước khi xác nhận."
