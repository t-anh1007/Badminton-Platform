---
type: use-case-spec-thesis
uc: UC12 (gộp UC30)
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC12-rut-tien.md
updated: 2026-11-17
---

# UC12 – Rút tiền và xử lý đối soát

| Rút tiền và xử lý đối soát | |
|---|---|
| Tiền điều kiện | Người dùng (Người chơi hoặc Chủ sân) đã đăng nhập. Số dư khả dụng đủ, số tiền rút từ 10.000đ. Ví chưa có yêu cầu rút nào đang xử lý. |
| Hậu điều kiện | Tiền được chuyển về tài khoản ngân hàng của người dùng và được ghi nhận đã chi. Mọi thao tác của Admin lên tiền đều có lý do và được lưu vết. |
| Actor chính | Người dùng (Người chơi, Chủ sân), Admin |
| Actor phụ | HTTT SePay |

**Basic flow**

| Người dùng | Admin | Hệ thống |
|---|---|---|
| 1. Mở ví, chọn rút tiền về ngân hàng. | | |
| | | 2. Hiển thị số dư và hạn mức rút miễn phí còn lại trong ngày. |
| 3. Nhập số tiền, mã ngân hàng, số tài khoản và tên chủ tài khoản. | | |
| 4. Bấm "Gửi yêu cầu rút tiền". | | |
| | | 5. Kiểm tra số tiền, số dư và yêu cầu đang xử lý. |
| | | 6. Tạo yêu cầu "Đang chờ xử lý" kèm mã rút tiền, tạm giữ số tiền. |
| | | 7. Thông báo cho Admin. |
| | 8. Mở hàng chờ rút tiền, xem tài khoản nhận và mã rút tiền. | |
| | 9. Chuyển khoản từ tài khoản nền tảng với nội dung là mã rút tiền. | |
| | | 10. Nhận thông báo tiền ra từ SePay. |
| | | 11. Khớp giao dịch theo mã rút tiền và số tiền. |
| | | 12. Ghi nhận đã chi, chuyển yêu cầu sang "Đã chi". |
| | | 13. Thông báo cho người dùng. |

**Alternative flow**

- **5. Người chơi rút quá 1.000.000đ trong ngày:**
  1. Hệ thống tính phí 1% trên phần vượt, trừ vào số tiền nhận về; tiếp tục bước 6. Chủ sân rút từ ví kinh doanh không chịu phí.
- **8. Người dùng hủy yêu cầu khi còn chờ xử lý:**
  1. Người dùng bấm "Hủy yêu cầu".
  2. Hệ thống trả số tiền tạm giữ (và phí nếu có) về số dư, kết thúc.
- **9. Admin từ chối yêu cầu:**
  1. Admin bấm "Từ chối", nhập lý do và xác nhận.
  2. Hệ thống trả số tiền tạm giữ (và phí nếu có) về số dư, thông báo cho người dùng, kết thúc.
- **10. Admin chuyển tiền từ tài khoản ngoài SePay:**
  1. Admin bấm "Đã chuyển", nhập mã tham chiếu và lý do, xác nhận hai bước.
  2. Hệ thống tiếp tục bước 12.
- **Giao dịch tiền vào không khớp khoản nào (từ UC11):**
  1. Admin xác định người chuyển, bấm "Gán ví cá nhân", nhập lý do và xác nhận.
  2. Hệ thống cộng đúng số tiền đã nhận vào ví của người đó, lưu vết thao tác.

**Exception flow**

- **5. Thông tin không hợp lệ:**
  1. Hệ thống báo "Nhập đủ thông tin và số tiền từ 10.000đ.", "Số tiền rút vượt quá số dư." hoặc "Đã có yêu cầu rút đang xử lý.", quay lại bước 3.
- **11. Giao dịch không khớp yêu cầu nào:**
  1. Hệ thống đưa giao dịch vào hàng chờ đối soát.
  2. Admin bấm "Gán yêu cầu rút" để gán cho đúng yêu cầu, hoặc đánh dấu giao dịch ngoài phạm vi, kèm lý do.
  3. Gán thành công thì hệ thống tiếp tục bước 12.
