---
type: use-case-spec-thesis
uc: UC14
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC14-tao-va-quan-ly-keo.md
updated: 2026-11-17
---

# UC14 – Tạo và quản lý kèo

| Tạo và quản lý kèo | |
|---|---|
| Tiền điều kiện | Người chơi có khung giờ đang giữ chỗ hoặc lượt đặt sân đã thanh toán của chính mình, còn ít nhất 24 giờ tới giờ chơi. Với kèo xếp hạng: người chơi đã khai trình độ cho hình thức đánh, không ở trình độ Mới chơi và đã chọn khu vực mùa giải. |
| Hậu điều kiện | Kèo được tạo, cấu hình bị khóa. Kèo từ lượt đặt sân đã thanh toán mở ngay để tìm người chơi; kèo từ khung giờ đang giữ chuyển sang thanh toán phần góp của chủ kèo (UC11). |
| Actor chính | Người chơi (chủ kèo) |
| Actor phụ | Người chơi được mời làm đồng đội |

**Basic flow**

| Chủ kèo | Hệ thống |
|---|---|
| 1. Bấm "Tạo kèo mới". | |
| | 2. Hiển thị các khung giờ đang giữ và lượt đặt sân đã thanh toán của người chơi. |
| 3. Chọn một khung giờ đang giữ. | |
| 4. Chọn chế độ (giao lưu hoặc xếp hạng), đánh đơn hoặc đánh đôi, tỷ lệ bên thua : bên thắng, thể thức và trình độ phù hợp. | |
| | 5. Hiển thị dòng tiền dự kiến: phần góp của chủ kèo, phí mỗi chỗ và khoản giữ chờ kết quả. |
| 6. Bấm "Công bố kèo". | |
| | 7. Kiểm tra điều kiện kèo xếp hạng. |
| | 8. Kiểm tra còn ít nhất 24 giờ tới giờ chơi và thể thức phù hợp thời lượng sân. |
| | 9. Tính hạn chốt kèo theo thời gian còn lại tới giờ chơi. |
| | 10. Tạo kèo, khóa cấu hình. |
| | 11. Chuyển sang thanh toán phần góp của chủ kèo (UC11). |

**Alternative flow**

- **3. Chọn lượt đặt sân đã thanh toán:**
  1. Hệ thống tính tiền sân đã trả là phần góp của chủ kèo.
  2. Ở bước 11, hệ thống mở kèo ngay để tìm người chơi, kết thúc.
- **Sau bước 11, kèo đôi muốn mời đồng đội:**
  1. Chủ kèo chọn người chơi, chọn "Đồng đội tự trả" hoặc "Tôi trả giúp", bấm "Gửi lời mời".
  2. Hệ thống gửi lời mời; người được mời bấm "Nhận lời" hoặc "Từ chối" trước hạn chốt kèo.
- **Sau bước 11, chủ kèo hủy kèo trước hạn chốt:**
  1. Chủ kèo bấm "Hủy kèo", rồi xác nhận.
  2. Hệ thống hủy kèo, hoàn 100% tiền người tham gia đã đóng vào ví. Kèo từ lượt đặt sân đã thanh toán thì lượt đặt sân được giữ nguyên.

**Exception flow**

- **7. Chưa đủ điều kiện kèo xếp hạng:**
  1. Hệ thống báo cần khai trình độ, cần chọn khu vực mùa giải hoặc trình độ Mới chơi chưa được chơi kèo xếp hạng; quay lại bước 4.
- **8. Còn dưới 24 giờ hoặc chọn BO5 cho sân từ 90 phút trở xuống:**
  1. Hệ thống báo "Chỉ tạo được kèo cho khung giờ còn ít nhất 24 giờ nữa." hoặc "Lượt đặt sân từ 90 phút trở xuống chỉ áp dụng thể thức BO3.", quay lại bước 3.
- **Hủy kèo sau hạn chốt:**
  1. Hệ thống báo kèo đã qua hạn chốt nên không thể hủy, hướng dẫn báo sự cố trong kèo (UC16b).
