---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - services/matchmaking-service/src/domain/seasons.ts (assertRankedEligibility; D59)
  - services/matchmaking-service/src/routes/matches.ts (POST /, GET /funding-preview, joins approve/reject, partner-invite, skill-range, cancel)
  - services/matchmaking-service/src/domain/matches.ts (computeMatchDeadline, createMatch)
  - services/matchmaking-service/src/domain/matchRules.ts (calculateMatchFunding)
  - services/matchmaking-service/src/domain/matchLifecycle.ts (cancelMatchByOrganizer, cancelExpiredDepositMatches)
  - services/matchmaking-service/src/lib/matchLifecycleEventConsumer.ts (handleMatchFeePaymentCompleted)
  - services/venue-booking-service/src/domain/hold.ts (promoteHoldToMatch)
  - docs/product/specs/competitive-matches.md (BR-CM-*), decision-log D56
---

# UC14 — Tạo và quản lý kèo

## 1. Use case ID

UC14

## 2. Use case name

Tạo và quản lý kèo

## 3. Mô tả

Chủ kèo (một người chơi) biến một khung giờ sân của mình thành kèo đấu để tìm đối thủ: chọn
chế độ, đơn/đôi, tỷ lệ ký quỹ, thể thức và khoảng trình độ. Hệ thống khóa cấu hình, tính tiền
mỗi chỗ và hạn chốt kèo. Sau khi mở, chủ kèo mời đồng đội, chỉnh khoảng trình độ hoặc hủy kèo
trước hạn chốt. Người tham gia giữ chỗ trực tiếp (UC15), không qua chủ kèo duyệt.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập với vai trò Người chơi.
- Có một trong hai nguồn của **chính mình**: khung giờ đang **giữ chỗ** (hold, UC09 bước 7) hoặc
  **booking đã thanh toán** (`Đã xác nhận`).
- Giờ bắt đầu còn **ít nhất 24 giờ**.
- Kèo **xếp hạng**: chủ kèo có Player Passport của loại hình (đơn/đôi), **không ở trình độ Mới chơi**
  (rating < 1200), đã chọn khu vực của mùa giải; cơ sở đã có tỉnh/thành.

## 5. Hậu điều kiện

- **Thành công:** kèo được tạo với cấu hình đã khóa, `tiền mỗi chỗ`, `phần của chủ kèo`, `hạn chốt`.
  - Nguồn booking đã trả: kèo `Đang mở` ngay.
  - Nguồn hold: kèo `Chờ cọc`; khi chủ kèo trả cọc (UC11), giữ chỗ được kéo dài tới hạn chốt
    và kèo chuyển `Đang mở`.
- **Thất bại:** không tạo kèo; nguồn (hold/booking) giữ nguyên.

## 6. Actor chính

Người chơi (chủ kèo).

## 7. Actor phụ

- **Người chơi khác:** người xin tham gia, đồng đội được mời (phản hồi lời mời).
- **Bộ hẹn giờ hệ thống:** hủy kèo `Chờ cọc` quá hạn; chốt kèo tại hạn chốt (use case riêng `Chốt kèo tại hạn chốt`).

## 8. Quan hệ

- `<<include>>` UC11 Thanh toán (cọc của chủ kèo, chỉ với nguồn hold).
- `<<extend>>`: Mời đồng đội · Điều chỉnh khoảng trình độ · Hủy kèo.

## 9. Basic flow — tạo kèo từ khung giờ đang giữ chỗ

| Chủ kèo | Hệ thống |
|---|---|
| 1. Ở trang Tìm kèo chọn **Tạo kèo**. | 2. Liệt kê nguồn kèo của người chơi (khung giờ đang giữ chỗ, booking đã thanh toán) và biểu mẫu cấu hình kèo. Người chơi chọn nguồn là khung giờ đang giữ chỗ. |
| 3. Chọn chế độ (**giao lưu / xếp hạng**), **đơn / đôi**, tỷ lệ ký quỹ **5:5 / 6:4 / 7:3** (thua : thắng), thể thức **BO3 / BO5**, khoảng trình độ (tùy chọn). | 4. Xem trước tiền: `tiền giữ chờ kết quả = P × (phần thua − phần thắng) / 10`, `tổng = P + tiền giữ`, `tiền mỗi chỗ = tổng / số chỗ`, phần lẻ do chủ kèo chịu (P = giá sân). |
| 5. Xác nhận tạo kèo. | 6. Nếu xếp hạng: kiểm Passport của loại hình, trình độ không phải Mới chơi, khu vực mùa giải. |
| | 7. Chuyển hold thành booking `Đang giữ chỗ` (gọi venue-booking-service), đọc lại ngữ cảnh booking: đúng chủ, còn giữ chỗ. |
| | 8. Kiểm: còn ≥ 24 giờ tới giờ chơi; booking ≤ 90 phút chỉ cho BO3; kèo xếp hạng cần cơ sở có tỉnh/thành. |
| | 9. Tính **hạn chốt** = thời điểm tạo + 6 / 12 / 18 / 24 giờ (tùy còn < 48 / 48–72 / 72–120 / ≥ 120 giờ tới giờ chơi). |
| | 10. Trong một giao dịch có khóa theo booking: kiểm booking chưa dùng cho kèo khác; tạo kèo trạng thái `Chờ cọc` với cấu hình đã khóa. Hiển thị khối trả cọc. |
| 11. Trả phần của chủ kèo (**include UC11**). | 12. Nhận `PaymentCompleted` vai trò chủ kèo: kéo dài giữ chỗ tới hạn chốt (+5 phút đệm), chuyển kèo `Đang mở`; kèo xuất hiện trong danh sách tìm kèo. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | Nguồn là **booking đã thanh toán** | Bỏ bước 7 và bước 11–12: tiền sân đã trả được coi là phần của chủ kèo, kèo `Đang mở` ngay khi tạo. |
| A2 | Gửi lại cùng yêu cầu tạo kèo (cùng booking, cùng cấu hình) | Trả lại kèo đã tạo, không tạo trùng. |
| A4 | **Mời đồng đội** (extend, kèo đôi) | Chủ kèo mời đích danh một người chơi; có thể hủy lời mời. Người được mời chấp nhận hoặc từ chối. Chỗ của đồng đội do đồng đội tự trả hoặc chủ kèo trả thay. Kèo xếp hạng: người được mời cũng phải đủ điều kiện như chủ kèo. |
| A5 | **Điều chỉnh khoảng trình độ** (extend) | Chủ kèo đổi trình độ tối thiểu / tối đa của kèo. |
| A6 | **Hủy kèo** (extend), trước hạn chốt | Hệ thống chuyển kèo `Đã hủy`, các lượt tham gia `Đã rút`, phát `MatchCancelled`, báo người tham gia. finance-service hoàn **100%** phần tiền mỗi người đã nộp vào ví cá nhân. Nguồn **booking đã thanh toán**: chỉ đóng lớp kèo, booking giữ nguyên `Đã xác nhận` và trở lại thành booking thường của chủ kèo. Nguồn **giữ chỗ**: hủy booking `Đang giữ chỗ` qua venue-booking-service, slot được nhả. |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 3–5 | — | Dữ liệu sai: không có hoặc có cả hai nguồn; trình độ tối thiểu lớn hơn tối đa — từ chối. |
| E2 | 6 | `PASSPORT_REQUIRED` / `NEWCOMER_RANKED_BLOCKED` / `SEASON_REGION_REQUIRED` | Kèo xếp hạng nhưng chưa khai trình độ loại hình, đang ở trình độ Mới chơi, hoặc chưa chọn khu vực mùa giải — từ chối. |
| E3 | 7 | `MATCH_HOLD_REQUIRED` | Chọn nguồn hold mà không có hold. |
| E4 | 7 | `MATCH_SLOT_NOT_HELD` | Hold không còn hiệu lực hoặc không thuộc chủ kèo. |
| E5 | 7 | `MATCH_BOOKING_NOT_OWNED` | Booking không phải của chủ kèo hoặc chưa thanh toán. |
| E6 | 8 | `MATCH_LEAD_TOO_SHORT` | Còn dưới 24 giờ tới giờ chơi. |
| E7 | 8 | `MATCH_FORMAT_NOT_ALLOWED` | Chọn BO5 cho booking ≤ 90 phút. |
| E8 | 8 | `MATCH_PROVINCE_REQUIRED` | Kèo xếp hạng nhưng cơ sở chưa có tỉnh/thành. |
| E9 | 10 | `BOOKING_MATCH_ALREADY_EXISTS` | Booking đã được dùng cho kèo khác. |
| E10 | 11 | — | Chủ kèo không trả cọc trong khoảng 12 phút: tác vụ nền hủy kèo `Chờ cọc`, slot được nhả. |
| E11 | 12 | — | Cọc về sau khi giữ chỗ đã hết: không mở kèo, kèo bị hủy và tiền cọc được hoàn. |
| E12 | A6 | `MATCH_ORGANIZER_ONLY` | Người hủy không phải chủ kèo. |
| E13 | A6 | `MATCH_LOCKED_USE_INCIDENT` | Đã qua hạn chốt hoặc đã bắt đầu chốt tiền — không hủy được, phải dùng luồng báo sự cố (UC16b). |

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-CM-01 | Nguồn kèo là hold còn hiệu lực hoặc booking đã thanh toán của chính chủ kèo. |
| BR-CM-02 | Chỉ tạo kèo khi còn ≥ 24 giờ tới giờ chơi. |
| — | Hạn chốt = thời điểm tạo + 6h (< 48h) · 12h (48–72h) · 18h (72–120h) · 24h (≥ 120h). |
| — | Tiền giữ chờ kết quả = P × (phần thua − phần thắng) / 10. Ví dụ đơn, 7:3, P = 200.000đ: giữ 80.000đ, mỗi bên nộp 140.000đ. |
| — | Cấu hình kèo bị khóa sau khi tạo (trừ khoảng trình độ). |
| — | Booking ≤ 90 phút chỉ dùng thể thức BO3. |
| BR-CM-21 | Chủ kèo chỉ hủy được trước hạn chốt; sau đó mọi vấn đề đi qua luồng sự cố. |
| BR-CM-59 | Kèo xếp hạng cần Passport của loại hình và khu vực của mùa giải. |
| D59 | Người chơi trình độ Mới chơi (rating < 1200) không được tạo hoặc tham gia kèo xếp hạng; kèo giao lưu vẫn cập nhật rating để lên trình. |
| BR-CM-72 | Chỗ trả thay do chủ kèo thanh toán vẫn đứng tên đồng đội được mời. |

## 13. Ghi chú phạm vi

- Các extension A4–A5 mới đối chiếu ở mức route (`matches.ts`); quy tắc chi tiết của lời mời
  chưa đọc. Nếu cần đưa vào báo cáo chi tiết hơn, đọc thêm `partnerInvites.ts`.
- Bỏ extension "Duyệt / từ chối người tham gia" (PO chốt 2026-11-04): route duyệt yêu cầu
  `pending` trong `joins.ts` còn trong code nhưng không có luồng tạo yêu cầu `pending`.
- Chốt kèo tại hạn chốt (đủ / thiếu người) thuộc use case `Chốt kèo tại hạn chốt` của Bộ hẹn giờ.
- Cảnh báo trùng lịch cá nhân (D54): trên giao diện hiện có ở bước giữ chỗ (UC09) và tham gia kèo
  (UC15), màn hình tạo kèo (`MatchCreatePanel`) không kiểm lại. Suy ra từ code, chưa tái hiện.
