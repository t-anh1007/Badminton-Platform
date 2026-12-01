---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - services/venue-booking-service/src/routes/bookings.ts (GET/POST /players/me/bookings/:id[/cancel])
  - services/venue-booking-service/src/domain/cancellation.ts (cancelBookingByPlayer, assertCancellable)
  - services/venue-booking-service/src/domain/cancellationPolicy.ts (CANCELLATION_POLICY, getRefundPercentageFromSnapshot)
  - services/finance-service/src/domain/refund.ts (refundCancelledBooking)
  - apps/web/src/components/BookingCancellationPanel.tsx
  - docs/product/specs/court-booking.md (BOK-08, BOK-09), finance-disputes.md (FIN-07)
---

# UC10 — Hủy booking và hoàn tiền

## 1. Use case ID

UC10 (extension `Hủy booking và nhận hoàn tiền` của Quản lý lịch sử đặt sân)

## 2. Use case name

Hủy booking và hoàn tiền

## 3. Mô tả

Người chơi tự hủy một lượt đặt sân đã xác nhận trước giờ chơi. Hệ thống tính mức hoàn theo
**chính sách hủy đã chụp lúc đặt**, nhả slot để bán lại và ghi hoàn tiền vào ví cá nhân bằng
cách đảo đồng thời ba vế: ví cá nhân người chơi, ví kinh doanh chủ sân và ví nền tảng.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập và là chủ của booking.
- Booking nguồn đặt trực tuyến (`marketplace`), trạng thái `Đã xác nhận`, chưa tới giờ bắt đầu.

## 5. Hậu điều kiện

- **Thành công:** booking `Đã hủy` (lý do `self`, lưu mức hoàn); slot được nhả; phát
  `BookingCancelled`; chủ sân nhận thông báo. finance-service ghi:
  - ví cá nhân **+ tiền hoàn**,
  - ngăn `chờ` ví kinh doanh **− 90% tiền hoàn**,
  - ví nền tảng **− 10% tiền hoàn**.
- **Hoàn 0%:** booking vẫn `Đã hủy`, không có bút toán tiền; doanh thu ghi nhận đã hủy để
  không thể mở tranh chấp đòi hoàn lần hai.
- **Luôn đúng:** mỗi booking chỉ được hoàn một lần; số dư không âm.

## 6. Actor chính

Người chơi.

## 7. Actor phụ

- **Chủ sân:** nhận thông báo khách đã hủy; doanh thu chờ giảm tương ứng.

## 8. Basic flow

| Người chơi | Hệ thống |
|---|---|
| 1. Mở danh sách lượt đặt sân, chọn **Hủy** ở một booking đã xác nhận. | 2. Tải chi tiết booking, tính **mức hoàn dự kiến** theo `policySnapshot` và số giờ còn lại tới giờ bắt đầu; hiển thị hộp xác nhận kèm mức hoàn. |
| 3. Xác nhận hủy. | 4. Kiểm booking tồn tại, thuộc người chơi, đang `Đã xác nhận`, chưa bắt đầu. Tính lại mức hoàn tại thời điểm xác nhận. |
| | 5. Trong một giao dịch: khóa lịch sân, kiểm booking không nằm trong đợt ngừng hoạt động của sân; chuyển booking sang `Đã hủy` (chỉ khi vẫn đang `Đã xác nhận`), lưu lý do và mức hoàn → slot được nhả. |
| | 6. Ghi outbox `BookingCancelled` (gross, mức hoàn, lý do `self`) và thông báo cho chủ sân; commit. |
| | 7. Trả kết quả `Đã hủy` + mức hoàn; giao diện tải lại danh sách. |
| | 8. finance-service nhận `BookingCancelled`: tính `tiền hoàn = gross × mức hoàn`, `hoa hồng đảo = 10% tiền hoàn`, `doanh thu đảo = phần còn lại`; đối chiếu bút toán gốc; ghi ba bút toán `refund` trong một giao dịch; giảm doanh thu của booking. |

## 9. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | Mức hoàn tính được là 0% (hủy dưới 6 giờ) | Bước 5–7 như thường; ở bước 8 không ghi bút toán tiền, chỉ đánh dấu doanh thu của booking đã hủy. Phần tiền không hoàn thuộc về chủ sân (đã trừ hoa hồng). |
| A2 | Booking còn `Đang giữ chỗ` (chưa thanh toán) | Xóa booking và hold, trả mức hoàn 0% — không phát sự kiện tiền (chính là thao tác "Đổi khung giờ" ở UC09-A5). |
| A3 | Người chơi gọi hủy lại sau khi lần trước đã ghi nhận nhưng phản hồi bị mất | Booking đã `Đã hủy` với lý do `self` → trả lại đúng kết quả và mức hoàn đã lưu, không xử lý lần hai. |
| A4 | Người chơi đóng hộp xác nhận ở bước 3 | Không thay đổi gì. |

## 10. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 4 | `BOOKING_NOT_FOUND` | Không tồn tại hoặc là booking tại quầy. |
| E2 | 4 | `FORBIDDEN` | Không phải booking của người chơi. |
| E3 | 4, 5 | `BOOKING_NOT_CONFIRMED` | Booking không ở `Đã xác nhận` hoặc vừa bị xử lý trước đó (hủy đồng thời). |
| E3a | A2 | `BOOKING_CHANGED_CONCURRENTLY` | Booking đang giữ chỗ vừa được thao tác khác xử lý trước (vd thanh toán vừa xác nhận); không xóa gì. |
| E4 | 4 | `BOOKING_ALREADY_STARTED` | Ca đã bắt đầu — không hủy được. |
| E5 | 5 | `SHUTDOWN_CANCELLATION_IN_PROGRESS` | Sân đang ngừng hoạt động và hệ thống đang tự hủy, hoàn 100% booking này. |
| E6 | 8 | — | Sự kiện `BookingCancelled` gửi lặp → bỏ qua (bảng sự kiện đã xử lý + kiểm đã có bút toán `refund`). |
| E7 | 8 | — | Bút toán gốc không khớp hoặc đảo sẽ làm số dư âm → không ghi, giữ sự kiện để xử lý lại (không mất tiền, không hoàn sai). |

## 11. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-BOK-05 | Chính sách hủy thống nhất toàn nền tảng, chủ sân không cấu hình: còn **≥ 24 giờ → 100%**, **6–24 giờ → 50%**, **< 6 giờ → 0%**. |
| BR-BOK-06 | Mức hoàn tính theo `policySnapshot` lúc đặt; nền tảng đổi chính sách về sau không áp ngược. |
| — | Chỉ hủy được booking `Đã xác nhận` trước giờ bắt đầu. |
| — | Hoàn = đảo ba vế cùng lúc; hoa hồng hoàn đúng tỷ lệ 10%. |
| — | Tiền hoàn vào số dư ví cá nhân, rút về ngân hàng theo UC12 (D59); không hoàn ngược ra ngân hàng (SePay không có API hoàn). |
| — | Chủ sân hủy, Admin hủy hoặc sân ngừng hoạt động thì **luôn hoàn 100%** (cùng cơ chế ở bước 8, ngoài phạm vi use case này). |

## 12. Ngoài phạm vi

- Booking đang làm nguồn cho một kèo (finance-service có nhánh xử lý riêng khi booking gắn
  với quỹ kèo) — PO chốt 2026-11-03: không mô tả trong báo cáo.
