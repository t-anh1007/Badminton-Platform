---
type: use-case-spec-thesis
uc: UC23 (gộp UC29 Duyệt hồ sơ chủ sân)
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC23-dang-ky-lam-chu-san.md
updated: 2026-11-17
---

# UC23 – Đăng ký làm chủ sân

| Đăng ký làm chủ sân | |
|---|---|
| Tiền điều kiện | Người chơi đã đăng nhập (tài khoản đã xác minh email). Tài khoản chưa có hồ sơ chủ sân, hoặc hồ sơ đã bị từ chối. |
| Hậu điều kiện | Hồ sơ được duyệt. Tài khoản có thêm vai trò Chủ sân, vẫn giữ vai trò Người chơi, và có ví kinh doanh số dư 0. |
| Actor chính | Người chơi, Admin |
| Actor phụ | Không có |

**Basic flow**

| Người chơi | Admin | Hệ thống |
|---|---|---|
| 1. Mở trang "Hợp tác chủ sân". | | |
| 2. Nhập tên tổ chức và thông tin liên hệ. | | |
| 3. Bấm "Gửi hồ sơ". | | |
| | | 4. Kiểm tra tài khoản chưa có hồ sơ. |
| | | 5. Tạo hồ sơ chờ duyệt kèm mã chủ sân. |
| | | 6. Thông báo cho Admin, báo "Hồ sơ đã được gửi để xét duyệt." |
| | 7. Mở mục "Duyệt chủ sân", xem hồ sơ. | |
| | 8. Bấm "Duyệt". | |
| | | 9. Chuyển hồ sơ sang đã duyệt. |
| | | 10. Cấp thêm vai trò Chủ sân và tạo ví kinh doanh. |
| | | 11. Thông báo cho người nộp hồ sơ. |
| 12. Mở lại trang, bấm "Làm mới phiên để chuyển vai trò". | | |
| | | 13. Chuyển sang khu vực quản lý sân. |

**Alternative flow**

- **8. Admin từ chối hồ sơ:**
  1. Admin nhập lý do, bấm "Từ chối".
  2. Hệ thống lưu lý do, thông báo cho người nộp.
  3. Người chơi thấy "Hồ sơ cần bổ sung" kèm lý do, bấm "Nộp lại hồ sơ", quay lại bước 2.

**Exception flow**

- **3. Bỏ trống thông tin:**
  1. Hệ thống báo "Vui lòng nhập tên tổ chức và thông tin liên hệ.", quay lại bước 2.
- **4. Tài khoản đã có hồ sơ đang chờ duyệt, đã duyệt hoặc tạm ngưng:**
  1. Hệ thống báo đã có hồ sơ, không tạo hồ sơ thứ hai.
- **8. Từ chối khi chưa nhập lý do:**
  1. Hệ thống báo "Nhập lý do từ chối.", quay lại bước 8.
- **13. Vai trò mới chưa có trong phiên:**
  1. Hệ thống báo "Vai trò mới chưa sẵn sàng trong phiên này. Hãy đăng nhập lại rồi thử lại."
