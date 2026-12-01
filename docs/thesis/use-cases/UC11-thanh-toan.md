---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - services/finance-service/src/routes/payments.ts (pay/balance, pay/sepay, topup-intents, webhooks/sepay)
  - services/finance-service/src/domain/payment.ts (payBookingWithBalance, createBookingSepayIntent)
  - services/finance-service/src/domain/sepayWebhook.ts (handleIncomingTransfer)
  - services/finance-service/src/domain/sepaySignature.ts, sepayPayInstruction.ts
  - services/finance-service/src/domain/wallet.ts (postLedgerEntry)
  - services/venue-booking-service/src/domain/booking.ts (getPaymentStatus)
  - apps/web/src/components/BookingPaymentPanel.tsx
  - services/venue-booking-service/src/lib/eventConsumer.ts (handlePaymentCompleted — chuyển từ UC09 ngày 17/11/2026)
  - docs/product/specs/finance-disputes.md (FIN-02, FIN-03, FIN-04, FIN-06)
---

# UC11 — Thanh toán

## 1. Use case ID

UC11

## 2. Use case name

Thanh toán

## 3. Mô tả

Người chơi trả tiền cho một khoản đang chờ thanh toán bằng **số dư ví cá nhân** hoặc
**chuyển khoản VietQR**. Với VietQR, SePay báo tiền vào qua webhook và hệ thống tự khớp
theo mã nội dung chuyển khoản. Use case được dùng chung (`<<include>>`) bởi UC09 Đặt sân,
UC14 Tạo kèo (phần đóng góp của chủ kèo), UC15 Tham gia kèo (ký quỹ) và Nạp tiền vào ví.
Đặc tả dưới đây lấy **thanh toán booking** làm luồng chính; khác biệt của các khoản khác ghi
ở mục 10.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập.
- Có một khoản đang chờ thanh toán thuộc về chính người chơi (vd booking `Đang giữ chỗ` còn hạn).

## 5. Hậu điều kiện

- **Thành công:** sổ cái ghi bút toán thanh toán (trả bằng ví) hoặc sự kiện SePay được khớp
  tự động (VietQR); phát `PaymentCompleted`. Với booking: booking `Đã xác nhận`, hold được xóa, phát
  `BookingConfirmed` (finance-service ghi doanh thu), người chơi và chủ sân nhận thông báo.
- **Tiền đã nhận nhưng không dùng được cho khoản này** (về muộn, chuyển thiếu, chuyển dư):
  phần tiền tương ứng được ghi có vào ví cá nhân — không mất tiền.
- **Luôn đúng:** sổ cái chỉ ghi thêm; số dư không âm; một khoản chỉ bị trừ tiền một lần.

## 6. Actor chính

Người chơi.

## 7. Actor phụ

- **HTTT SePay:** gửi webhook giao dịch tiền vào, có chữ ký HMAC-SHA256.
- **Chủ sân:** nhận thông báo có lịch đặt mới khi booking được xác nhận.
- **Bộ hẹn giờ hệ thống:** nhả giữ chỗ và hủy booking quá hạn 10 phút.
- **Admin:** xử lý giao dịch không khớp mã ở hàng chờ đối soát (UC30, ngoài phạm vi use case này).

## 8. Basic flow — Thanh toán booking bằng số dư ví

| Người chơi | Hệ thống |
|---|---|
| 1. Ở khối thanh toán, chọn phương thức **Số dư ví**. | 2. Hiển thị số tiền cần trả và thời gian giữ chỗ còn lại. |
| 3. Nhấn thanh toán. | 4. Hỏi venue-booking-service trạng thái booking: đúng chủ booking và còn trả được (`stillPayable`). |
| | 5. Trong một giao dịch: khóa ví cá nhân (`FOR UPDATE`), đọc lại số dư, kiểm đủ tiền. |
| | 6. Ghi bút toán `payment` âm vào ví cá nhân. |
| | 7. Ghi outbox `PaymentCompleted`, commit giao dịch. |
| | 8. venue-booking-service nhận `PaymentCompleted`: booking còn `Đang giữ chỗ`, hold còn hạn và sân còn nhận lịch → chuyển booking sang `Đã xác nhận`, xóa hold, phát `BookingConfirmed`, gửi thông báo cho người chơi và chủ sân. |
| | 9. Giao diện hỏi lại trạng thái booking định kỳ; khi booking `Đã xác nhận` thì chuyển người chơi tới trang xác nhận đặt sân. |

## 9. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | Người chơi chọn **Chuyển khoản VietQR** ở bước 1 | Hệ thống kiểm như bước 4, tạo `PaymentIntent` với **mã nội dung** duy nhất (`KLT` + 8 ký tự), trả hướng dẫn chuyển khoản và mã QR. Người chơi chuyển khoản bằng app ngân hàng. SePay gửi webhook tiền vào → xem A2. Giao diện hỏi lại trạng thái tới khi xác nhận. |
| A2 | Nhận webhook tiền vào | Hệ thống kiểm chữ ký HMAC (`X-SePay-Signature`, `X-SePay-Timestamp`); bỏ qua nếu giao dịch đã xử lý (theo mã giao dịch ngân hàng); tìm `PaymentIntent` đang chờ theo mã nội dung; hỏi trạng thái booking. Còn hạn và **đủ tiền** → đánh dấu intent `completed`, ghi nhận sự kiện SePay khớp tự động, phát `PaymentCompleted`. |
| A3 | Chuyển **dư** (A2, số tiền > cần trả) | Như A2; phần dư ghi có vào ví cá nhân (bút toán `overpay`). |
| A4 | Khoản cần trả là **ký quỹ kèo** hoặc **đóng góp của chủ kèo** | Cùng hai phương thức. Điều kiện còn trả được là khoản đóng góp còn `pending` và kèo còn trong thời gian thu tiền. |
| A5 | **Nạp tiền** vào ví (từ UC12) | Chỉ có VietQR. Webhook khớp → ghi có ví cá nhân **đúng số tiền thực nhận**, không phát `PaymentCompleted`. Tiền nạp thuộc số dư ví, rút được theo UC12 (D59). |

## 10. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 4, A1 | `FORBIDDEN` | Booking không thuộc người chơi. |
| E2 | 4, A1 | `HOLD_EXPIRED` | Hết thời gian giữ chỗ — không cho thanh toán. |
| E3 | 5 | `INSUFFICIENT_BALANCE` | Số dư không đủ (hoặc chưa có ví). Số dư không đổi; người chơi có thể đổi sang VietQR. |
| E4 | 6 | `ALREADY_PAID` | Hai yêu cầu trả cùng lúc: chỉ mục `ledger_payment_once` của CSDL cho một bút toán; yêu cầu sau bị từ chối, không trừ tiền lần hai. |
| E5 | A2 | `INVALID_WEBHOOK_SIGNATURE` | Chữ ký sai hoặc thiếu — từ chối (401), không ghi gì. |
| E6 | A2 | — | Không khớp mã nội dung nào → lưu sự kiện SePay `unmatched`, **không ví nào đổi**, chuyển hàng chờ đối soát của Admin (UC30). |
| E7 | A2 | — | Tiền về khi booking đã hết hạn → ghi có **toàn bộ** vào ví cá nhân (bút toán `late_payment`), intent `failed`, **không** khôi phục booking. |
| E8 | A2 | — | Chuyển **thiếu** → ghi có ví cá nhân đúng số thực nhận (bút toán `partial_payment`); booking vẫn `Đang giữ chỗ`, intent vẫn chờ — người chơi có thể trả bằng ví trong thời gian giữ chỗ còn lại. |
| E9 | A2 | — | Webhook gửi lặp → bỏ qua (idempotent theo mã giao dịch ngân hàng). |
| E10 | 1–9 | — | Hết 10 phút giữ chỗ mà chưa thanh toán xong: giao diện báo "Hết thời gian giữ chỗ, hãy chọn lại khung giờ" và quay về UC09 bước 3; tác vụ nền nhả hold, chuyển booking `Đã hủy`. |
| E11 | 8 | — | `PaymentCompleted` gửi lặp: venue-booking-service bỏ qua nhờ bảng sự kiện đã xử lý, không xác nhận hai lần. |
| E12 | 8 | — | Tiền về khi hold đã hết hạn **hoặc** sân đang ngừng hoạt động (`COURT_SHUTTING_DOWN`): booking không được xác nhận, phát `PaymentTooLate`; finance-service ghi có toàn bộ tiền vào ví cá nhân như E7. |

## 11. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-FIN-03 | Chỉ trả bằng ví **cá nhân**; ví kinh doanh của chủ sân không dùng để thanh toán. |
| — | Sổ cái append-only, số dư không âm; khóa ví trước khi đọc số dư để chống ghi đè. |
| — | Webhook phải có chữ ký HMAC-SHA256 hợp lệ trên `{timestamp}.{raw_body}`. |
| — | Mọi tiền vào đều phải được giải trình: khớp tự động, ghi có ví, hoặc vào hàng chờ đối soát. |
| D24 | Chuyển dư: phần dư ghi có ví cá nhân. |
| FIN-06 | Tiền về muộn: ghi có toàn bộ vào ví, không phục hồi booking. |
| BR-BOK-04 | Chỉ xác nhận booking khi còn `Đang giữ chỗ` và hold chưa hết hạn; quá hạn thì không phục hồi (chuyển từ UC09). |
| — | SePay không có API hoàn tiền; mọi khoản hoàn ghi vào ví trong hệ thống. |

## 12. Câu hỏi cần xác nhận

- Không có. Theo D59, mọi khoản ghi có vào ví (nạp, chuyển dư, chuyển thiếu, về muộn, hoàn) đều
  thuộc số dư khả dụng và rút được theo UC12. Cột `withdrawable` vẫn được code cập nhật cho dữ liệu
  cũ nhưng không còn là điều kiện rút (`withdrawal.ts:74`).
