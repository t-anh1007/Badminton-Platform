---
type: use-case-spec-thesis
uc: UC10
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC10-huy-booking-hoan-tien.md
updated: 2026-11-17
---

# UC10 – Hủy lượt đặt sân và hoàn tiền

| Hủy lượt đặt sân và hoàn tiền | |
|---|---|
| Tiền điều kiện | Người chơi đã đăng nhập, có lượt đặt sân trực tuyến đã xác nhận và chưa tới giờ chơi. |
| Hậu điều kiện | Lượt đặt sân bị hủy, khung giờ mở lại cho người khác. Tiền hoàn theo chính sách được cộng vào ví người chơi; doanh thu của chủ sân và phí nền tảng giảm tương ứng. |
| Actor chính | Người chơi |
| Actor phụ | Chủ sân (nhận thông báo) |

**Basic flow**

| Người chơi | Hệ thống |
|---|---|
| 1. Mở danh sách lượt đặt sân. | |
| 2. Bấm "Xem mức hoàn" ở lượt đặt sân cần hủy. | |
| | 3. Tính mức hoàn theo chính sách hủy ghi lại lúc đặt: còn từ 24 giờ hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn. |
| | 4. Hiển thị mức hoàn dự kiến. |
| 5. Bấm "Xác nhận hủy". | |
| | 6. Kiểm tra lượt đặt sân vẫn đã xác nhận và chưa tới giờ chơi. |
| | 7. Hủy lượt đặt sân, mở lại khung giờ. |
| | 8. Cộng tiền hoàn vào ví người chơi. |
| | 9. Giảm doanh thu chờ của chủ sân và phí nền tảng theo số tiền hoàn. |
| | 10. Gửi thông báo cho chủ sân. |
| | 11. Báo hủy thành công kèm mức hoàn. |

**Alternative flow**

- **5. Người chơi đổi ý:**
  1. Người chơi bấm "Giữ lượt đặt sân".
  2. Hệ thống giữ nguyên lượt đặt sân, kết thúc.
- **8. Mức hoàn 0%:**
  1. Hệ thống bỏ qua bước 8 và 9, toàn bộ tiền sân thuộc về chủ sân; tiếp tục bước 10.

**Exception flow**

- **6. Ca chơi đã bắt đầu:**
  1. Hệ thống báo "Ca đã bắt đầu nên không thể hủy hoặc điều chỉnh."
- **6. Sân đang ngừng hoạt động và đang tự hủy lịch này:**
  1. Hệ thống báo "Lịch đặt này đang được sân xử lý hủy và hoàn tiền." (lịch được hoàn 100% theo UC24).
