# Đối chiếu AD-009 — UC09 Đặt sân

- Nguồn: `docs/thesis/use-cases/UC09-dat-san.md` (bản đầy đủ, cập nhật 17/11/2026: kết thúc ở bước chuyển sang UC11).
- Sơ đồ: `dsl/AD-009_Dat_san.ad` → `png/AD-009_Dat_san.png` (cả sơ đồ), `png/AD-009_Dat_san-p1..p3.png` (3 trang A4,
  rộng 15,4 cm, chữ ≈ 8,5pt).
- Làn: Người chơi | Hệ thống (đúng 2 cột của Basic Flow).
- Phân loại lỗi: lỗi bước 4–8 là **Loại R** (quay lại "Chọn các khung giờ liền nhau hoặc đổi ngày"), căn cứ
  `apps/web/src/pages/BookingPage.tsx`: `run()` chỉ `setError`, màn hình giữ nguyên.
- Quy ước PO 17/11/2026: bước sang use case khác thì vẽ nút kết thúc có nhãn tên use case đó.

## Bảng đối chiếu

| Bước đặc tả | Vị trí trên sơ đồ | Khớp |
|---|---|---|
| 1. Mở trang đặt sân, chọn sân con và ngày | Người chơi, khối đầu tiên | Khớp |
| 2. Hiển thị lịch trống kèm giá | Hệ thống, "Hiển thị lịch theo ngày…" (đích của vòng L1) | Khớp |
| 3. Chọn khung giờ liền nhau | Người chơi, "Chọn các khung giờ liền nhau hoặc đổi ngày" (đích của vòng L2) | Khớp |
| 4. Kiểm thời lượng, kiểm slot phía server, trả tổng tiền | Hệ thống: "Kiểm tra thời lượng…", hai hình thoi tối đa/tối thiểu, "Kiểm tra slot…", "Hiển thị tổng tiền…" | Khớp |
| 5. Nhấn XÁC NHẬN | Người chơi, "Nhấn "XÁC NHẬN"" | Khớp |
| 6. Kiểm trùng lịch cá nhân | Hệ thống, "Kiểm tra trùng lịch cá nhân…" + hình thoi | Khớp |
| 7. Tạo giữ chỗ 10 phút | Hệ thống, "Tạo giữ chỗ 10 phút…" + hình thoi | Khớp |
| 8. Tạo booking Đang giữ chỗ, chụp giá, chính sách hủy, hiện đồng hồ | Hình thoi hạn giữ chỗ → "Tạo booking…" → "Hiển thị đồng hồ…" | Khớp |
| 9. Chọn thanh toán | Người chơi, "Chọn thanh toán hoặc "Đổi khung giờ"" + "[Thanh toán]" | Khớp |
| 10. Chuyển sang UC11, kết thúc | Nút kết thúc "Chuyển sang UC11 Thanh toán" | Khớp |
| A1 Chưa đăng nhập (bước 4 và 6) | Hai cụm "[Chưa đăng nhập]" → "Mở hộp…" → "Đăng nhập" rồi đi tiếp | Khớp |
| A2 Trùng lịch cá nhân | "[Có lịch trùng]" → cảnh báo → "[Chọn "Vẫn tiếp tục"]" đi tiếp / "[Đóng cảnh báo]" quay lại L2 | Khớp |
| A3 Chưa đủ thời lượng tối thiểu | "[Chưa đủ thời lượng tối thiểu]" → báo số khung cần thêm → L2 | Khớp |
| A4 Vượt thời lượng tối đa | "[Vượt thời lượng tối đa]" → giữ lựa chọn cũ → L2 | Khớp |
| A5 Đổi khung giờ ở bước 9 | "[Đổi khung giờ]" → hủy booking, nhả slot → L2 | Khớp |
| A6 Đổi ngày | "[Đổi ngày]" → xóa lựa chọn, tải lịch ngày mới → L1 (bước 2) | Khớp |
| E1–E5 (bước 4) | "[Slot không hợp lệ]" → báo lỗi tương ứng → L2 | Khớp (gộp một nhánh: cùng bước, cùng cách xử lý) |
| E1, E3, E4, E6–E10 (bước 7) | "[Giữ chỗ bị từ chối]" → báo lỗi tương ứng → L2 | Khớp (gộp như trên) |
| E11 HOLD_EXPIRED (bước 8) | "[Giữ chỗ đã hết hạn]" → báo → L2 | Khớp |

Kiểm bằng mắt trên cả 3 trang xuất (17/11/2026): hình thoi không chữ; nhãn `[...]` đủ nghĩa đối lập, không bị vạch
làn cắt; không có hình thoi gộp luồng; mỗi khối một mũi tên vào đỉnh, đường quay lại vào cạnh trái; đường vuông góc;
nút kết thúc có nhãn; điểm cắt trang nằm trong khe, không cắt chữ, mỗi trang lặp lại hàng tiêu đề làn.

## Danh sách Cần hỏi

| # | Vị trí | Vấn đề | Đề xuất |
|---|---|---|---|
| 1 | UC09 E3 bước 10 (bản cũ) | Đặc tả cũ ghi "xử lý như E10", code xử lý như tiền về muộn. | Đã xử lý: chuyển sang UC11 E12, ghi đúng theo code. |
| 2 | Bộ hẹn giờ hệ thống | Sau khi tách, UC09 không còn việc của tác vụ nền; việc nhả giữ chỗ quá hạn nằm ở UC11. | Không cần làn riêng. |
