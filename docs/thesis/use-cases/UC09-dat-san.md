---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - services/venue-booking-service/src/routes/discovery.ts (search, availability, select-slot, holds)
  - services/venue-booking-service/src/domain/slotSelection.ts, hold.ts, booking.ts
  - services/venue-booking-service/src/lib/eventConsumer.ts (handlePaymentCompleted)
  - services/venue-booking-service/src/lib/scheduler.ts (reapExpiredHolds)
  - apps/web/src/pages/BookingPage.tsx (attemptBooking, confirm, returnToSlotSelection)
  - docs/product/specs/court-booking.md (BOK-01..07, BR-BOK-*)
---

# UC09 — Đặt sân

## 1. Use case ID

UC09

## 2. Use case name

Đặt sân

## 3. Mô tả

Người chơi chọn sân con, ngày và các khung giờ liền nhau, hệ thống giữ chỗ 10 phút và tạo
lượt đặt chờ thanh toán, rồi chuyển người chơi sang UC11 Thanh toán. Việc xác nhận lượt đặt khi
tiền về trong thời gian giữ chỗ thuộc UC11 (PO chốt 17/11/2026: mỗi use case chỉ mô tả thao tác
của chính nó, bước sang use case khác thì kết thúc).

## 4. Tiền điều kiện

- Cơ sở đủ điều kiện hiển thị: chủ sân đã được duyệt, có sân con đang hoạt động, có giờ mở và biểu giá.
- Người chơi đã đăng nhập (bắt buộc từ bước chọn slot; nếu chưa, hệ thống mở hộp đăng nhập — xem A1).
- Người chơi không có lượt đặt sân khác đang chờ thanh toán.

## 5. Hậu điều kiện

- **Thành công:** có booking `Đang giữ chỗ` còn hạn 10 phút, slot bị giữ (hold + ràng buộc `EXCLUDE`);
  giá và chính sách hủy được chụp lại tại thời điểm tạo booking; người chơi được chuyển sang UC11.
- **Đổi khung giờ:** booking đang giữ chỗ bị hủy, slot được nhả, người chơi chọn lại.
- Xác nhận booking, hết hạn giữ chỗ khi đang thanh toán, tiền về muộn: xem UC11.

## 6. Actor chính

Người chơi.

## 7. Actor phụ

- Không có. Chủ sân (nhận thông báo lịch mới), HTTT SePay và bộ hẹn giờ (dọn giữ chỗ quá hạn) tham gia ở UC11.

## 8. Quan hệ

- `<<include>>` UC11 Thanh toán.
- Được UC14 Tạo kèo dùng lại phần giữ chỗ (hold chuyển sang mục đích kèo) — không thuộc phạm vi đặc tả này.

## 9. Basic flow

| Người chơi | Hệ thống |
|---|---|
| 1. Mở trang đặt sân của một cơ sở, chọn sân con và ngày. | 2. Hiển thị lịch trống theo ngày: các khung giờ còn trống, đã giữ, đã đặt, đóng cửa, kèm giá từng khung. |
| 3. Chọn một hoặc nhiều khung giờ liền nhau. | 4. Kiểm thời lượng theo quy tắc đặt sân của sân con (tối thiểu, tối đa, bước). Gọi kiểm tra slot phía server: không ở quá khứ, sân không đang ngừng hoạt động, không bị khóa lịch, không vướng lịch khác. Trả về tổng tiền tính theo biểu giá. |
| 5. Nhấn **XÁC NHẬN**. | 6. Kiểm tra trùng lịch cá nhân của người chơi (booking và kèo khác cùng giờ). Không trùng thì đi tiếp bước 7. |
| | 7. Tạo **giữ chỗ 10 phút** (hold) trong một giao dịch: khóa theo người chơi và theo lịch sân, kiểm cơ sở khả dụng, sân hoạt động, không khóa lịch, không có booking xác nhận trùng; ràng buộc `EXCLUDE` của CSDL chặn hai hold chồng giờ. |
| | 8. Tạo booking trạng thái `Đang giữ chỗ` từ hold, chụp **giá** và **chính sách hủy** tại thời điểm này. Hiển thị đồng hồ đếm ngược và khối thanh toán. |
| 9. Chọn thanh toán. | 10. Chuyển sang **UC11 Thanh toán** (include). Use case kết thúc. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | Chưa đăng nhập khi chọn slot hoặc xác nhận | Hệ thống mở hộp **Đăng nhập để đặt sân**; đăng nhập xong tự thực hiện lại thao tác vừa bị chặn. Quay lại bước 4 hoặc 6. |
| A2 | Bước 6 phát hiện trùng lịch cá nhân | Hiện cảnh báo danh sách lịch trùng. Người chơi chọn **Vẫn tiếp tục** → bước 7 (không chặn, vì có thể đặt hộ người khác); hoặc đóng cảnh báo → dừng, giữ lựa chọn. |
| A3 | Chọn chưa đủ thời lượng tối thiểu | Không gọi server; hiện số khung giờ cần chọn thêm, chưa cho xác nhận. Quay lại bước 3. |
| A4 | Chọn quá thời lượng tối đa | Chặn tại giao diện, giữ lựa chọn cũ, báo giới hạn. Quay lại bước 3. |
| A5 | Ở bước 9, người chơi bấm **Đổi khung giờ** thay vì thanh toán | Hủy booking đang giữ chỗ, nhả slot, tải lại lịch trống. Quay lại bước 3. |
| A6 | Người chơi đổi ngày | Xóa lựa chọn hiện tại, tải lịch của ngày mới. Quay lại bước 2. |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 4, 7 | `SLOT_IN_PAST` | Khung giờ đã qua — từ chối. |
| E2 | 4 | `INVALID_DURATION` | Thời lượng sai quy tắc đặt sân — từ chối. |
| E3 | 4, 7 | `COURT_SHUTTING_DOWN` | Sân/cơ sở đang ngừng hoạt động, không nhận lịch mới. |
| E4 | 4, 7 | `COURT_CLOSED` | Sân đã khóa lịch trong khung giờ. |
| E5 | 4 | `SLOT_CONFLICT` | Khoảng chọn vướng lịch khác; trả về khoảng bị vướng. |
| E6 | 7 | `VENUE_NOT_AVAILABLE` | Chủ sân không còn ở trạng thái đã duyệt (vd bị khóa). |
| E7 | 7 | `COURT_INACTIVE` | Sân con đã tạm ngưng. |
| E8 | 7 | `CHECKOUT_IN_PROGRESS` | Người chơi đang có một lượt đặt khác chờ thanh toán (vd mở tab khác) — báo hạn của lượt đó. |
| E9 | 7 | `SLOT_ALREADY_BOOKED` | Đã có booking xác nhận trùng giờ. |
| E10 | 7 | `SLOT_ON_HOLD` | Hai người giữ cùng lúc: CSDL chỉ cho một người thắng, người sau nhận "Khung giờ vừa có người khác giữ chỗ". |
| E11 | 8 | `HOLD_EXPIRED` | Hold hết hạn trước khi kịp tạo booking. |

Mọi lỗi ở bước 4–8 là lỗi tại chỗ: giao diện hiện thông báo, người chơi ở lại màn hình và quay lại bước 3
(`BookingPage.tsx`: `run()` chỉ đặt thông báo lỗi). Hết 10 phút giữ chỗ khi đang thanh toán, tiền về muộn và
sự kiện `PaymentCompleted` gửi lặp nay đặc tả ở UC11 (E10–E12).

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-BOK-01 | Chỉ cơ sở đủ điều kiện mới xuất hiện trong tìm kiếm và mới đặt được. |
| BR-BOK-02 | Giữ chỗ 10 phút. |
| BR-BOK-03 | Chống đặt trùng bằng ràng buộc CSDL (`EXCLUDE`) cộng khóa lịch sân. |
| BR-BOK-11 | Không đặt khung giờ đã qua. |
| BR-VEN-10 | Thời lượng theo quy tắc đặt sân của sân con (tối thiểu, tối đa, bước). |
| — | Mỗi người chơi tối đa một lượt đặt đang chờ thanh toán. |
| — | Giá và chính sách hủy được chụp tại thời điểm tạo booking; thay đổi biểu giá sau đó không ảnh hưởng. |
| — | Trùng lịch cá nhân chỉ cảnh báo, không chặn. |

## 13. Câu hỏi cần xác nhận

- Không có. Các nhánh đều đối chiếu được với code và spec `court-booking.md`.
