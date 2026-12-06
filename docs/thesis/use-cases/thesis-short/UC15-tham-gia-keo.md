---
type: use-case-spec-thesis
uc: UC15
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC15-tham-gia-keo.md
updated: 2026-11-17
---

# UC15 – Tham gia / rút khỏi kèo

| Tham gia / rút khỏi kèo | |
|---|---|
| Tiền điều kiện | Người chơi đã đăng nhập, không phải chủ kèo và chưa tham gia kèo đó. Kèo đang mở, chưa tới hạn chốt. Với kèo xếp hạng: người chơi đã khai trình độ, không ở trình độ Mới chơi và đã chọn khu vực mùa giải. |
| Hậu điều kiện | Người chơi được giữ một chỗ trong đội đã chọn trong 10 phút và chuyển sang thanh toán phí tham gia (UC11). Khi rút khỏi kèo: chỗ mở lại, phí đã đóng được hoàn 100% vào ví. |
| Actor chính | Người chơi |
| Actor phụ | AI (Gemini) |

**Basic flow**

| Người chơi | Hệ thống |
|---|---|
| 1. Mở trang Tìm kèo. | |
| 2. Lọc kèo theo thời gian, khu vực, trình độ và phí. | |
| | 3. Hiển thị các kèo còn chỗ kèm phí tham gia và đội còn trống. |
| 4. Mở một kèo và chọn đội. | |
| 5. Bấm "Tham gia và thanh toán". | |
| | 6. Kiểm tra kèo còn mở, chưa tới hạn chốt và người chơi đủ điều kiện. |
| | 7. Kiểm tra đội đã chọn còn chỗ. |
| | 8. Giữ chỗ trong đội 10 phút. |
| | 9. Chuyển sang thanh toán phí tham gia (UC11). |

**Alternative flow**

- **2. Nhờ hệ thống gợi ý kèo:**
  1. Hệ thống chọn các kèo hợp với trình độ của người chơi và xếp theo mức phù hợp.
  2. AI viết lời giải thích cho từng kèo gợi ý; AI lỗi thì dùng lời giải thích soạn sẵn.
  3. Người chơi tự chọn kèo, tiếp tục bước 4.
- **5. Trùng lịch với lượt đặt sân hoặc kèo khác:**
  1. Hệ thống hiện "Cảnh báo trùng lịch".
  2. Người chơi bấm "Vẫn tiếp tục" để sang bước 6, hoặc "Quay lại" để về bước 4.
- **4. Người chơi đã tham gia muốn rút khỏi kèo:**
  1. Người chơi bấm "Rút khỏi kèo", rồi "Xác nhận rút khỏi kèo".
  2. Hệ thống mở lại chỗ, hoàn 100% phí đã đóng vào ví, báo "Đã rút khỏi kèo.", kết thúc.

**Exception flow**

- **6. Kèo không còn mở:**
  1. Hệ thống báo "Kèo không còn mở nhận người chơi.", kết thúc.
- **7. Đội đã đủ người hoặc chỗ cuối đang có người thanh toán:**
  1. Hệ thống báo "Đội này đã đủ người. Hãy chọn đội còn chỗ." hoặc "Kèo đã hết chỗ hoặc đang có người thanh toán.", quay lại bước 4.
- **Rút khỏi kèo sau hạn chốt:**
  1. Hệ thống báo "Sau hạn chốt kèo không thể rút khỏi kèo. Nếu có vấn đề, hãy báo sự cố."
