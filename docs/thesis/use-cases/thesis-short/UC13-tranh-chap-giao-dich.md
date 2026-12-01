---
type: use-case-spec-thesis
uc: UC13 (gộp phần giao dịch của UC31)
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC13-tranh-chap-giao-dich.md
updated: 2026-11-17
---

# UC13 – Gửi và xử lý tranh chấp giao dịch

| Gửi và xử lý tranh chấp giao dịch | |
|---|---|
| Tiền điều kiện | Người chơi đã thanh toán lượt đặt sân bằng chuyển khoản VietQR. Ca chơi đã kết thúc chưa quá 24 giờ. Lượt đặt sân chưa có tranh chấp. |
| Hậu điều kiện | Tranh chấp được giải quyết kèm lý do. Phần hoàn (nếu có) được cộng vào ví người chơi, phần doanh thu còn lại chuyển cho chủ sân. Người chơi và chủ sân nhận thông báo. |
| Actor chính | Người chơi, Admin |
| Actor phụ | Chủ sân (nhận thông báo) |

**Basic flow**

| Người chơi | Admin | Hệ thống |
|---|---|---|
| 1. Mở mục "Hỗ trợ sau ca chơi". | | |
| | | 2. Liệt kê các ca chơi còn được gửi tranh chấp. |
| 3. Bấm "Báo vấn đề" ở ca chơi cần khiếu nại. | | |
| 4. Chọn vấn đề, nhập mô tả ngắn và số điện thoại liên hệ. | | |
| 5. Thêm ảnh bằng chứng (không bắt buộc, tối đa 5 ảnh). | | |
| 6. Bấm "Gửi yêu cầu". | | |
| | | 7. Kiểm tra lại điều kiện gửi tranh chấp. |
| | | 8. Tạo tranh chấp "Đang xem xét", tạm giữ doanh thu của lượt đặt sân này. |
| | | 9. Thông báo cho Admin. |
| | 10. Mở "Hàng đợi tranh chấp", xem nội dung và ảnh bằng chứng. | |
| | 11. Chọn "Hoàn toàn bộ", nhập lý do quyết định. | |
| | 12. Bấm "Xem lại & xác nhận", rồi "Xác nhận quyết định". | |
| | | 13. Cộng tiền hoàn vào ví người chơi. |
| | | 14. Chuyển phần doanh thu còn lại cho chủ sân. |
| | | 15. Đóng tranh chấp, lưu vết quyết định. |
| | | 16. Thông báo kết quả cho người chơi và chủ sân. |

**Alternative flow**

- **11. Admin hoàn một phần:**
  1. Admin chọn "Hoàn một phần", nhập số tiền hoàn và lý do; tiếp tục bước 12.
- **11. Admin bác tranh chấp:**
  1. Admin chọn "Bác tranh chấp", nhập lý do; tiếp tục bước 12.
  2. Hệ thống bỏ qua bước 13, toàn bộ doanh thu chuyển cho chủ sân.

**Exception flow**

- **2. Không có ca chơi đủ điều kiện:**
  1. Hệ thống hiện "Hiện không có lượt đặt sân cần hỗ trợ", kết thúc.
- **7. Đã quá 24 giờ hoặc lượt đặt sân đã có tranh chấp:**
  1. Hệ thống báo "Đã hết hạn khiếu nại 24 giờ." hoặc "Lượt đặt sân đã có tranh chấp.", kết thúc.
- **12. Số tiền hoàn không hợp lệ:**
  1. Hệ thống báo "Nhập số tiền hoàn hợp lệ, không vượt giá trị lượt đặt sân.", quay lại bước 11.
