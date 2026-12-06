---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-04
source:
  - services/finance-service/src/routes/financeOperations.ts (dispute-eligible, disputes, dispute-evidence-upload, admin/disputes, admin/disputes/:id/resolve)
  - services/finance-service/src/domain/dispute.ts (listEligibleDisputeBookings, createDispute, resolveDispute)
  - services/finance-service/src/domain/revenue.ts (releaseAt = endAt + 24h), revenueRelease.ts
  - docs/product/specs/finance-disputes.md (FIN-11, FIN-12, D11)
---

# UC13 — Gửi và xử lý tranh chấp giao dịch

Gộp UC13 (Người chơi gửi tranh chấp) và phần tranh chấp giao dịch của UC31 (Admin xử lý).

## 1. Use case ID

UC13 (kèm UC31a)

## 2. Use case name

Gửi và xử lý tranh chấp giao dịch

## 3. Mô tả

Sau khi ca chơi kết thúc, trong 24 giờ người chơi được gửi tranh chấp về lượt đặt sân (sân
không đúng mô tả, không vào được sân…). Doanh thu của đúng booking đó bị giữ ở ngăn `chờ`
của chủ sân. Admin xem xét và chọn hoàn toàn bộ, hoàn một phần hoặc bác; hệ thống đảo ba vế
cho phần hoàn và gỡ giữ phần doanh thu còn lại cho chủ sân.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập, là người đã thanh toán booking **qua chuyển khoản VietQR** (xem mục 12).
- Booking chưa bị hủy, ca chơi **đã kết thúc** và **chưa quá 24 giờ** kể từ giờ kết thúc
  (doanh thu chưa được chuyển sang khả dụng).
- Booking chưa có tranh chấp nào (mỗi booking chỉ một tranh chấp).

## 5. Hậu điều kiện

- **Sau khi gửi:** tranh chấp `Đang mở`; doanh thu booking không được tự chuyển sang khả dụng
  dù đã qua mốc 24 giờ; Admin nhận thông báo.
- **Sau khi Admin xử lý:** tranh chấp `Đã giải quyết` kèm quyết định, số tiền hoàn, Admin xử lý;
  phần hoàn (nếu có) vào ví cá nhân người chơi; phần doanh thu ròng còn lại
  chuyển từ `chờ` sang `khả dụng` cho chủ sân; ghi nhật ký kiểm toán; thông báo người chơi và
  chủ sân. Quyết định là cuối cùng.

## 6. Actor chính

- Người chơi (gửi tranh chấp).
- Admin (xử lý tranh chấp).

## 7. Actor phụ

- **Chủ sân:** bị giữ doanh thu của booking, nhận thông báo kết quả.
- **Bộ hẹn giờ hệ thống:** chuyển doanh thu sang khả dụng sau 24 giờ cho booking không có tranh chấp.

## 8. Basic flow

| Người chơi / Admin | Hệ thống |
|---|---|
| 1. **Người chơi** mở mục khiếu nại giao dịch. | 2. Liệt kê booking đủ điều kiện: đã thanh toán qua VietQR, đã kết thúc, chưa quá mốc 24 giờ, chưa hủy, chưa có tranh chấp. |
| 3. Chọn booking, nhập lý do, số điện thoại liên hệ, tải lên tối đa 5 ảnh bằng chứng, gửi. | 4. Cấp URL tải ảnh vào kho riêng tư (`finance/disputes`) cho từng ảnh. |
| | 5. Trong một giao dịch có khóa theo booking (cùng khóa với tác vụ chuyển doanh thu): kiểm lại mọi điều kiện ở mục 4, chuẩn hóa số điện thoại. |
| | 6. Tạo tranh chấp `Đang mở`, hạn xử lý = mốc chuyển doanh thu; thông báo cho Admin. Từ đây tác vụ nền **bỏ qua** booking này khi chuyển doanh thu sang khả dụng. |
| 7. **Admin** mở hàng chờ tranh chấp (tranh chấp đang mở xếp trước, cũ trước), xem lý do, bằng chứng, booking. | |
| 8. Chọn quyết định **Hoàn toàn bộ / Hoàn một phần (nhập số tiền) / Bác**, nhập lý do bắt buộc. | 9. Trong một giao dịch: kiểm tranh chấp còn mở, doanh thu chưa chuyển; tính `tiền hoàn` (toàn bộ = giá trị còn lại; một phần = số Admin nhập; bác = 0); kiểm không vượt giá trị còn lại và khớp phân bổ 90/10. |
| | 10. Nếu `tiền hoàn > 0`: ví cá nhân **+ tiền hoàn**, ngăn `chờ` ví kinh doanh **− 90%**, ví nền tảng **− 10%**. |
| | 11. Chuyển phần doanh thu ròng còn lại từ `chờ` sang `khả dụng` của chủ sân; đánh dấu doanh thu đã chuyển. |
| | 12. Cập nhật tranh chấp `Đã giải quyết`; ghi nhật ký kiểm toán (Admin, quyết định, số tiền, lý do); phát `DisputeResolved`; thông báo người chơi và chủ sân. |

## 9. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | Người chơi không đính kèm ảnh | Hợp lệ (0–5 ảnh); bỏ bước 4. |
| A2 | Admin chọn **Bác** | Không có bút toán tiền; bước 11–12 như thường — toàn bộ doanh thu ròng chuyển cho chủ sân. |
| A3 | Admin chọn **Hoàn một phần** | Tiền hoàn = số Admin nhập; chủ sân nhận phần ròng còn lại. |
| A4 | Người chơi theo dõi tranh chấp | Xem danh sách tranh chấp của mình cùng trạng thái và kết quả. |

## 10. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 5 | `BOOKING_NOT_FOUND` | Không có doanh thu ghi nhận cho booking. |
| E2 | 5 | `FORBIDDEN` | Người gửi không có thanh toán VietQR hoàn tất cho booking (không phải người trả tiền, hoặc đã trả bằng số dư ví). |
| E3 | 5 | `BOOKING_CANCELLED` | Booking đã hủy — dùng luồng hủy (UC10), không tranh chấp. |
| E4 | 5 | `BOOKING_NOT_ENDED` | Ca chưa kết thúc — hướng dẫn dùng luồng hủy. |
| E5 | 5 | `DISPUTE_EXPIRED` | Đã quá 24 giờ hoặc doanh thu đã chuyển. |
| E6 | 5 | `DISPUTE_EXISTS` | Booking đã có tranh chấp. |
| E7 | 3 | — | Số điện thoại sai định dạng, lý do trống, hoặc quá 5 ảnh — từ chối khi kiểm dữ liệu. |
| E8 | 9 | `DISPUTE_RESOLVED` | Tranh chấp đã được xử lý (hai Admin xử lý cùng lúc). |
| E9 | 9 | `REVENUE_RELEASED` | Doanh thu đã chuyển, không xử lý được. |
| E10 | 9 | `INVALID_REFUND` | Số tiền hoàn vượt giá trị còn lại hoặc không khớp phân bổ. |
| E11 | 11 | `NEGATIVE_BALANCE` | Ngăn `chờ` của chủ sân không đủ — không ghi gì. |

## 11. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| FIN-11 | Chỉ gửi tranh chấp trong 24 giờ sau khi ca kết thúc; booking đã hủy hoặc chưa kết thúc không tranh chấp được. |
| D11 | Mốc hết hạn tranh chấp trùng mốc chuyển doanh thu chủ sân sang khả dụng (`releaseAt = giờ kết thúc + 24 giờ`). |
| FIN-12 | Tranh chấp đang mở chỉ giữ doanh thu của **đúng booking đó**, không khóa cả ví chủ sân. |
| — | Mỗi booking một tranh chấp; tối đa 5 ảnh bằng chứng; số điện thoại Việt Nam 10 số. |
| — | Quyết định của Admin bắt buộc có lý do, được ghi nhật ký kiểm toán, và là cuối cùng. |
| — | Hoàn = đảo ba vế (cá nhân +, kinh doanh − 90%, nền tảng − 10%); tiền hoàn vào số dư ví, rút theo UC12 (D59). |

## 12. Giới hạn hiện tại

- Danh sách booking đủ điều kiện và bước kiểm quyền (`createDispute`) đều dựa trên
  `PaymentIntent` trạng thái `completed`, bản ghi chỉ có khi thanh toán **VietQR**. Booking trả
  bằng **số dư ví** vì vậy không gửi được tranh chấp. PO chốt 2026-11-03: đặc tả mô tả đúng hành
  vi hiện tại (suy ra từ code, chưa tái hiện trên môi trường chạy). Có thể nêu ở mục hạn chế /
  hướng phát triển của báo cáo.
