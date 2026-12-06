---
type: use-case-spec-thesis
uc: UC09
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC09-dat-san.md
updated: 2026-11-17
---

# UC09 – Đặt sân

| Đặt sân | |
|---|---|
| Tiền điều kiện | Cơ sở đang nhận đặt sân, có sân con hoạt động, có giờ mở cửa và bảng giá. Người chơi không có lượt đặt sân khác đang chờ thanh toán. |
| Hậu điều kiện | Có một lượt đặt sân "Đang giữ chỗ" trong 10 phút, giá và chính sách hủy được ghi lại. Người chơi chuyển sang bước thanh toán (UC11). |
| Actor chính | Người chơi |
| Actor phụ | Không có |

**Basic flow**

| Người chơi | Hệ thống |
|---|---|
| 1. Mở trang đặt sân của cơ sở. | |
| 2. Chọn sân con và ngày chơi. | |
| | 3. Hiển thị lịch trong ngày kèm giá từng khung giờ. |
| 4. Chọn các khung giờ trống liền nhau. | |
| | 5. Kiểm tra thời lượng theo quy tắc đặt sân của sân. |
| | 6. Kiểm tra khung giờ còn đặt được. |
| | 7. Hiển thị tổng tiền. |
| 8. Bấm "XÁC NHẬN". | |
| | 9. Kiểm tra trùng lịch với các lượt đặt sân và kèo khác của người chơi. |
| | 10. Giữ chỗ khung giờ trong 10 phút. |
| | 11. Tạo lượt đặt sân "Đang giữ chỗ", ghi lại giá và chính sách hủy. |
| | 12. Hiển thị đồng hồ đếm ngược và chuyển sang thanh toán (UC11). |

**Alternative flow**

- **4. Muốn đổi ngày:**
  1. Người chơi chọn ngày khác.
  2. Hệ thống bỏ lựa chọn cũ, hiển thị lịch của ngày mới, quay lại bước 4.
- **6. Chưa đăng nhập:**
  1. Hệ thống mở hộp "Đăng nhập để đặt sân".
  2. Người chơi đăng nhập, hệ thống tiếp tục bước 6.
- **9. Có lịch trùng:**
  1. Hệ thống hiện "Cảnh báo trùng lịch" kèm danh sách lịch trùng.
  2. Người chơi bấm "Vẫn tiếp tục" để sang bước 10, hoặc "Quay lại" để về bước 4.
- **12. Muốn đổi khung giờ:**
  1. Người chơi bấm "Đổi khung giờ".
  2. Hệ thống hủy giữ chỗ, báo "Đã nhả lượt giữ chỗ. Chọn lại khung giờ bạn muốn đặt.", quay lại bước 4.

**Exception flow**

- **5. Chưa đủ thời lượng tối thiểu:**
  1. Hệ thống báo số khung giờ cần chọn thêm, chưa cho xác nhận, quay lại bước 4.
- **5. Vượt thời lượng tối đa:**
  1. Hệ thống báo "Mỗi lượt đặt tối đa … phút. Hãy bỏ bớt một khung giờ.", quay lại bước 4.
- **6. Khung giờ không còn đặt được** (đã qua, sân khóa lịch, sân ngừng nhận lịch hoặc vướng lịch khác):
  1. Hệ thống báo lý do tương ứng, quay lại bước 4.
- **10. Không giữ được chỗ** (người khác vừa giữ, hoặc người chơi đang có lượt đặt sân khác chờ thanh toán):
  1. Hệ thống báo "Khung giờ vừa có người khác giữ chỗ." hoặc nhắc hoàn tất lượt đặt sân đang chờ, quay lại bước 4.
