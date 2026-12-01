---
type: state-machines
status: draft-for-po-review
updated: 2026-11-06
format: OpenBA-Kit (ma trận chuyển trạng thái)
---

# Sơ đồ trạng thái (Chương 4.3)

## ST-01 — Booking (lượt đặt sân)

- **Sơ đồ:** `docs/thesis/diagrams/st-01-booking.puml`
- **Nguồn code:** `services/venue-booking-service/prisma/schema.prisma` (`BookingStatus`, `CancellationReason`);
  `src/domain/booking.ts` (`createBookingFromHold`, `getPaymentStatus`, `reapExpiredHeldBookings`,
  `completeEndedBookings`, nhánh chốt kèo); `src/domain/cancellation.ts`; `src/domain/internalBooking.ts`;
  `src/lib/eventConsumer.ts` (`handlePaymentCompleted`); `src/domain/operationalShutdown.ts`.

| Trạng thái | Ý nghĩa |
|---|---|
| `held` Đang giữ chỗ | Booking đã tạo từ hold, chờ thanh toán (10 phút) hoặc chờ chốt kèo (giữ chỗ kèo tới hạn chốt). Slot bị chặn. |
| `confirmed` Đã xác nhận | Đã thanh toán (hoặc booking tại quầy). Slot bị chặn bởi ràng buộc CSDL. |
| `completed` Hoàn thành | Ca chơi đã kết thúc. Trạng thái cuối. |
| `cancelled` Đã hủy | Slot được nhả. Trạng thái cuối, không phục hồi. |

Ma trận chuyển trạng thái:

| # | Trạng thái hiện tại | Sự kiện kích hoạt | Điều kiện | Trạng thái tiếp theo | Vai trò thực hiện | Hành động kèm theo |
|---|---|---|---|---|---|---|
| 1 | (chưa có) | Tạo booking từ giữ chỗ | Hold thuộc người chơi, chưa hết hạn | `held` | Người chơi (UC09, UC14) | Chụp giá, chính sách hủy |
| 2 | (chưa có) | Ghi booking tại quầy | Không trùng booking đã xác nhận | `confirmed` | Chủ sân (UC25) | Không thu tiền, không hoa hồng |
| 3 | `held` | `PaymentCompleted` | Còn hạn giữ chỗ, sân không ngừng nhận lịch | `confirmed` | Hệ thống | Xóa hold, phát `BookingConfirmed`, thông báo hai bên |
| 4 | `held` | Chốt kèo tại hạn chốt | Đủ người và đủ tiền, giữ chỗ kèo còn hiệu lực | `confirmed` | Hệ thống (Bộ hẹn giờ) | Trả tiền sân từ quỹ kèo |
| 5 | `held` | Hết hạn giữ chỗ | `holdExpiresAt ≤ now`, không thuộc đợt hủy do ngừng hoạt động | `cancelled` | Hệ thống (Bộ hẹn giờ, hoặc khi hỏi trạng thái thanh toán) | Nhả slot |
| 6 | `held` | `PaymentCompleted` đến muộn | Đã hết hạn giữ chỗ | `cancelled` | Hệ thống | Phát `PaymentTooLate` (finance cộng tiền vào ví) |
| 7 | `held` | Chốt kèo thiếu người / thu hồi | — | `cancelled` | Hệ thống | Hoàn ký quỹ (finance) |
| 8 | `held` | Sân / cơ sở ngừng hoạt động | Booking bị ảnh hưởng theo chế độ | `cancelled` | Hệ thống (UC24) | Hoàn tiền đã trả, thông báo bắt buộc |
| 9 | `held` | Người chơi "Đổi khung giờ" | Booking không thuộc đợt hủy do ngừng hoạt động | (xóa bản ghi) | Người chơi (UC09-A5) | Xóa booking và hold |
| 10 | `confirmed` | Đổi sân con | Chưa tới giờ bắt đầu, cùng giờ cùng giá | `confirmed` | Chủ sân (UC25) | Thông báo người chơi |
| 11 | `confirmed` | Người chơi hủy | Booking trực tuyến, chưa bắt đầu | `cancelled` | Người chơi (UC10) | Lý do `self`, hoàn theo chính sách đã chụp (100% / 50% / 0%) |
| 12 | `confirmed` | Chủ sân hủy | Chưa bắt đầu | `cancelled` | Chủ sân (UC25) | Lý do `provider_fault`, hoàn 100% |
| 13 | `confirmed` | Admin hủy | Booking trực tuyến, chưa bắt đầu, có ghi chú lý do | `cancelled` | Admin | Lý do `platform_admin`, hoàn 100% |
| 14 | `confirmed` | Sân / cơ sở ngừng hoạt động | Booking kết thúc sau thời điểm đóng (đóng theo lịch) hoặc chưa kết thúc (sự cố) | `cancelled` | Hệ thống (UC24) | Hoàn 100%, thông báo bắt buộc |
| 15 | `confirmed` | Tới giờ kết thúc ca | `endAt ≤ now`, không thuộc đợt hủy do ngừng hoạt động | `completed` | Hệ thống (Bộ hẹn giờ) | Phát `BookingCompleted` |

Ghi chú:

- Trạng thái `completed` không có chuyển tiếp ra. Tranh chấp giao dịch (UC13) và việc chuyển doanh thu sang
  khả dụng sau 24 giờ do finance-service quản lý, không đổi trạng thái booking.
- Chuyển tiếp 9 xóa hẳn bản ghi booking (`deleteMany` trong `cancelBookingByPlayer`), nên trên sơ đồ là
  chuyển tới trạng thái kết thúc chứ không phải `cancelled`.
- Booking tại quầy (`source = internal`) do chủ sân hủy cũng chuyển `cancelled` với lý do `provider_fault`
  (`internalBooking.ts`), không có tiền để hoàn.
