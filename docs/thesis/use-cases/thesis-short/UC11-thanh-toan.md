---
type: use-case-spec-thesis
uc: UC11
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC11-thanh-toan.md
updated: 2026-11-17
---

# UC11 – Thanh toán

| Thanh toán | |
|---|---|
| Tiền điều kiện | Người chơi có một khoản chờ thanh toán của chính mình còn trong thời hạn: lượt đặt sân đang giữ chỗ (từ UC09), phần góp của chủ kèo (từ UC14) hoặc phí tham gia kèo (từ UC15). |
| Hậu điều kiện | Khoản được thanh toán đúng một lần. Lượt đặt sân được xác nhận, chủ sân nhận lịch mới. Tiền chuyển dư, chuyển thiếu hoặc về muộn được cộng vào ví, không mất tiền. |
| Actor chính | Người chơi |
| Actor phụ | HTTT SePay, Chủ sân (nhận thông báo) |

**Basic flow**

| Người chơi | Hệ thống |
|---|---|
| | 1. Hiển thị số tiền cần trả, thời gian giữ chỗ còn lại và các phương thức thanh toán. |
| 2. Chọn "Số dư ví". | |
| 3. Bấm "Thanh toán số dư". | |
| | 4. Kiểm tra lượt đặt sân còn trong thời gian giữ chỗ. |
| | 5. Kiểm tra số dư ví đủ để thanh toán. |
| | 6. Trừ tiền trong ví. |
| | 7. Xác nhận lượt đặt sân. |
| | 8. Gửi thông báo cho người chơi và chủ sân. |
| | 9. Chuyển tới trang xác nhận đặt sân. |

**Alternative flow**

- **2. Chọn "Chuyển khoản VietQR":**
  1. Người chơi bấm "Tạo mã SePay".
  2. Hệ thống hiển thị mã QR, số tài khoản và nội dung chuyển khoản.
  3. Người chơi chuyển khoản bằng ứng dụng ngân hàng.
  4. SePay báo có tiền vào.
  5. Hệ thống khớp giao dịch theo nội dung chuyển khoản, tiếp tục bước 7. Nếu chuyển dư, phần dư được cộng vào ví.
- **7. Khoản là phần góp của chủ kèo:**
  1. Hệ thống giữ sân tới hạn chốt kèo và mở kèo để tìm người chơi.
  2. Hệ thống báo cho chủ kèo, kết thúc.
- **7. Khoản là phí tham gia kèo:**
  1. Hệ thống xác nhận chỗ của người chơi trong kèo.
  2. Kèo đủ người thì chuyển sang "Đủ người"; hệ thống báo cho các bên, kết thúc.

**Exception flow**

- **4. Hết thời gian giữ chỗ:**
  1. Hệ thống báo "Hết thời gian giữ chỗ, hãy chọn lại khung giờ." và hủy khoản chờ thanh toán (lượt đặt sân, kèo chưa mở hoặc chỗ trong kèo).
  2. Người chơi quay lại chọn khung giờ (UC09) hoặc chọn kèo khác (UC15).
- **5. Số dư không đủ:**
  1. Hệ thống báo "Số dư không đủ."
  2. Người chơi bấm "Đổi phương thức" để chuyển khoản VietQR, quay lại bước 2.
- **2.5. Chuyển thiếu:**
  1. Hệ thống cộng số tiền đã nhận vào ví, khoản vẫn chờ thanh toán; người chơi trả phần còn lại trong thời gian giữ chỗ.
- **2.5. Tiền về sau khi hết thời gian giữ chỗ hoặc khi sân đã ngừng nhận lịch:**
  1. Hệ thống không xác nhận lượt đặt sân, cộng toàn bộ số tiền vào ví người chơi.
- **2.5. Nội dung chuyển khoản không khớp khoản nào:**
  1. Hệ thống đưa giao dịch vào hàng chờ đối soát của Admin (UC12), không cộng tiền cho ai.
