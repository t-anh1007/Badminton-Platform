---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-04
source:
  - services/matchmaking-service/src/domain/seasons.ts (assertRankedEligibility; D59)
  - services/matchmaking-service/src/domain/scheduleConflicts.ts, apps/web/src/pages/MatchDetailPage.tsx (D54)
  - services/finance-service/src/domain/matchFee.ts (hoàn ký quỹ)
  - services/matchmaking-service/src/routes/matches.ts (GET /, GET /suggestions/ai, POST /:matchId/joins, POST /:matchId/joins/:joinId/withdraw)
  - services/matchmaking-service/src/domain/matches.ts (findPublicMatches, requestJoin)
  - services/matchmaking-service/src/domain/joins.ts (JOIN_HOLD_MINUTES, reservedTeamSlots, releaseExpiredApprovedJoins)
  - services/matchmaking-service/src/domain/matchLifecycle.ts (withdrawJoin)
  - services/matchmaking-service/src/domain/aiMatchmaker.ts (suggestAiMatches)
  - services/matchmaking-service/src/lib/matchLifecycleEventConsumer.ts (handleMatchFeePaymentCompleted, role participant)
  - services/finance-service/src/routes/payments.ts (matches/:matchId/joins/:joinId/pay/*)
  - docs/product/specs/competitive-matches.md (BR-CM-05, BR-CM-07, BR-CM-44, D50)
---

# UC15 — Tham gia / rút khỏi kèo

## 1. Use case ID

UC15 (kèm extension UC15A Gợi ý kèo bằng AI, UC15_1 Rút khỏi kèo)

## 2. Use case name

Tham gia / rút khỏi kèo

## 3. Mô tả

Người chơi tìm kèo đang mở (tự lọc hoặc nhờ AI gợi ý), chọn đội còn chỗ và giữ chỗ 10 phút
để nộp ký quỹ. Nộp đủ thì lượt tham gia được xác nhận; kèo đủ người chuyển `Đủ người`. Trước
hạn chốt, người chơi được rút khỏi kèo và nhận lại ký quỹ.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập với vai trò Người chơi, không phải chủ kèo của kèo đó.
- Kèo `Đang mở`, đã cấu hình trình độ, **chưa tới hạn chốt**.
- Kèo xếp hạng: người chơi có Player Passport của loại hình, **không ở trình độ Mới chơi** (rating < 1200),
  đã chọn khu vực mùa giải.
- Người chơi chưa có lượt tham gia đang hoạt động trong kèo.

## 5. Hậu điều kiện

- **Tham gia thành công:** lượt tham gia `Đã xác nhận` ở một đội; ký quỹ nằm ở ngăn tạm giữ của
  ví nền tảng gắn với kèo, đội, chỗ (không vào ví chủ kèo); kèo đủ chỗ thì `Đủ người`.
- **Hết 10 phút chưa nộp:** chỗ được nhả cho người khác.
- **Rút khỏi kèo:** lượt tham gia `Đã rút`, chỗ mở lại; ký quỹ đã nộp được hoàn.

## 6. Actor chính

Người chơi (người tham gia).

## 7. Actor phụ

- **AI (Gemini):** viết lời giải thích cho danh sách kèo gợi ý; không tự tham gia hộ.
- **Bộ hẹn giờ hệ thống:** nhả chỗ giữ quá 10 phút chưa thanh toán.

## 8. Quan hệ

- `<<include>>` UC11 Thanh toán (ký quỹ tham gia).
- `<<extend>>` UC15A Gợi ý kèo bằng AI; UC15_1 Rút khỏi kèo.

## 9. Basic flow — tham gia kèo

| Người chơi | Hệ thống |
|---|---|
| 1. Mở trang Tìm kèo, lọc theo thời gian, khu vực, trình độ, phí. | 2. Hiển thị danh sách kèo công khai còn chỗ kèm phí mỗi chỗ, đội còn trống. |
| 3. Chọn một kèo, chọn đội, nhấn **Tham gia**. | 4. Trong một giao dịch có khóa theo kèo: kiểm kèo còn mở, chưa tới hạn chốt, người chơi không phải chủ kèo; nếu là kèo xếp hạng thì kiểm Passport, trình độ không phải Mới chơi, khu vực mùa giải. |
| | 5. Nhả các chỗ giữ quá 10 phút; kiểm người chơi chưa có lượt tham gia đang hoạt động, kèo còn chỗ, **đội đã chọn còn chỗ** (đơn: chỉ đội B; đôi: 1 chỗ đội A cạnh chủ kèo, 2 chỗ đội B). |
| | 6. Tạo lượt tham gia giữ chỗ (**10 phút**), ghi outbox để finance-service mở khoản ký quỹ chờ thanh toán. Hiển thị khối thanh toán và đồng hồ. |
| 7. Nộp ký quỹ (**include UC11**: ví hoặc VietQR). | 8. Nhận `PaymentCompleted` vai trò người tham gia: chuyển lượt tham gia `Đã xác nhận`; nếu đủ chỗ thì kèo `Đủ người`; thông báo cho các bên. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | **Gợi ý kèo bằng AI** (extend, ở bước 1) | Hệ thống chỉ lấy kèo thuộc loại hình người chơi đã có Passport; tính điểm phù hợp giữa rating của người chơi và khoảng trình độ của kèo, kèm bộ lọc thời gian / khu vực người chơi chọn; xếp theo điểm giảm dần. AI viết lời giải thích cho từng gợi ý. Người chơi tự chọn kèo → bước 3. |
| A2 | AI lỗi hoặc hết quota | Vẫn trả danh sách gợi ý với lời giải thích dựng sẵn từ điểm phù hợp. |
| A3 | Kèo phí 0đ | Lượt tham gia `Đã xác nhận` ngay ở bước 6, bỏ bước 7–8; đủ chỗ thì kèo `Đủ người`. |
| A4 | **Rút khỏi kèo** (extend), trước hạn chốt | Người chơi chọn Rút. Hệ thống kiểm lượt tham gia của chính người chơi đang giữ chỗ hoặc đã xác nhận; ghi lệnh rút; lượt tham gia `Đã rút`, mở lại chỗ; hoàn ký quỹ đã nộp vào ví cá nhân. |
| A5 | Nhiều người cùng bấm tham gia chỗ cuối | Khóa theo kèo tuần tự hóa: người giữ trước được chỗ, người sau nhận `MATCH_FULL` / `MATCH_TEAM_FULL`. |
| A6 | **Trùng lịch cá nhân** (trước bước tham gia hoặc trước bước nộp ký quỹ) | Giao diện liệt kê booking và kèo đang hoạt động trùng giờ. Người chơi chọn **Vẫn tiếp tục** để đi tiếp; không chặn, vì có thể đặt hộ người khác (D54). |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 4 | `MATCH_NOT_FOUND` | Kèo không tồn tại. |
| E2 | 4 | `MATCH_NOT_OPEN` | Kèo không còn mở hoặc đã tới hạn chốt. |
| E3 | 4 | `ORGANIZER_ALREADY_PARTICIPATES` | Chủ kèo không tự tham gia kèo của mình. |
| E4 | 4 | `PASSPORT_REQUIRED` / `NEWCOMER_RANKED_BLOCKED` / `SEASON_REGION_REQUIRED` | Kèo xếp hạng nhưng người chơi chưa khai trình độ loại hình, đang ở trình độ Mới chơi, hoặc chưa chọn khu vực mùa giải. |
| E5 | 5 | `JOIN_ALREADY_ACTIVE` | Đã có lượt tham gia đang hoạt động. |
| E6 | 5 | `MATCH_FULL` | Kèo hết chỗ hoặc chỗ cuối đang có người thanh toán. |
| E7 | 5 | `MATCH_TEAM_FULL` | Đội đã chọn đủ người — chọn đội khác. |
| E8 | 7 | — | Hết 10 phút chưa nộp: tác vụ nền chuyển lượt tham gia thành bị từ chối, nhả chỗ. Tiền VietQR về muộn được ghi có vào ví cá nhân (xem UC11). |
| E9 | A4 | `JOIN_NOT_FOUND` | Không có lượt tham gia của người chơi. |
| E10 | A4 | `JOIN_NOT_WITHDRAWABLE` | Lượt tham gia không ở trạng thái rút được. |
| E11 | A4 | `JOIN_LOCKED_AT_CUTOFF` | Đã qua hạn chốt — không rút được, phải báo sự cố (UC16b). |

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| D50 | Người bấm tham gia trước giữ chỗ để thanh toán trong **10 phút**. |
| BR-CM-05 | Đơn: người tham gia chỉ vào đội B. Đôi: 1 chỗ đội A (cạnh chủ kèo) và 2 chỗ đội B. |
| BR-CM-07 | Sau hạn chốt danh sách người chơi bị khóa; không tham gia, không rút. |
| BR-CM-44 | AI chỉ gợi ý kèo thuộc loại hình người chơi đã có Passport. |
| D59 | Người chơi trình độ Mới chơi (rating < 1200) không được tham gia kèo xếp hạng; kèo giao lưu vẫn cập nhật rating. |
| D54 | Trùng lịch cá nhân chỉ cảnh báo, không chặn. |
| — | Ký quỹ vào ngăn tạm giữ của ví nền tảng, gắn kèo + đội + chỗ; không vào ví chủ kèo. |
| — | AI chỉ xếp hạng và giải thích; người chơi tự quyết định tham gia. |
| — | Rút trước hạn chốt được hoàn ký quỹ vào ví cá nhân. |

## 13. Ghi chú cho PO

- Lượt tham gia qua API hiện tại được **giữ chỗ ngay** (trạng thái `approved` + 10 phút thanh
  toán), không qua chủ kèo duyệt. Code vẫn còn route duyệt / từ chối yêu cầu `pending`
  (`joins.ts`), nhưng không tìm thấy nơi tạo yêu cầu `pending`; PO đã chốt bỏ extension này (xem UC14 mục 13).
- Khi rút (A4), bút toán hoàn trả đủ khoản ký quỹ từ ngăn tạm giữ của ví nền tảng vào ví cá nhân
  (`matchFee.ts`); tiền này thuộc số dư ví, rút được theo UC12.
