---
type: use-case-spec
level: A
format: cockburn (OpenBA-Kit rules/06, _templates/26)
status: draft-for-po-review
updated: 2026-11-17
source:
  - docs/product/specs/venue-scheduling.md (VEN-03..VEN-07, BR-VEN-03, BR-VEN-10), decision-log.md (D5, D49, D55)
  - services/venue-booking-service/src/routes/venues.ts (POST /, PATCH /:id, POST /:venueId/courts, PATCH /courts/:courtId, POST /courts/:courtId/activate, POST /:id/activate)
  - services/venue-booking-service/src/routes/schedule.ts (operating-hours, closures, pricing, booking-rule)
  - services/venue-booking-service/src/routes/uploads.ts (POST /providers/me/uploads)
  - services/venue-booking-service/src/routes/operationalShutdown.ts (GET, preview, confirm, reactivate)
  - services/venue-booking-service/src/domain/venue.ts (createVenue, updateVenue, isVenueSearchable), court.ts, schedule.ts, pricing.ts, bookingRule.ts
  - services/venue-booking-service/src/domain/operationalShutdown.ts, operationalShutdownPolicy.ts
  - apps/web/src/pages/manage/ManageVenuesPage.tsx, ManageVenueDetailPage.tsx, OperationalShutdownDialog.tsx
---

# UC24 — Quản lý cơ sở và sân con

## 1. Thông tin chung

- **Use Case ID:** UC24
- **Tên Use Case:** Quản lý cơ sở và sân con
- **Phạm vi (Scope):** Web App, venue-booking-service (lưu cấu hình, ngừng hoạt động), finance-service
  (ước tính và thực hiện hoàn tiền khi ngừng hoạt động), Cloudflare R2 (ảnh sân)
- **Cấp độ (Level):** Sea Level (mục tiêu người dùng)
- **Tác nhân chính (Primary Actor):** Chủ sân
- **Tác nhân phụ:** Người chơi (bị ảnh hưởng khi sân ngừng hoạt động, nhận thông báo và hoàn tiền);
  Bộ hẹn giờ hệ thống (chuyển trạng thái ngừng hoạt động, xử lý hủy và hoàn tiền theo lô)
- **Các bên liên quan & Kỳ vọng:**
  - Chủ sân: đưa sân lên bán nhanh, chỉnh giá và giờ khi cần, đóng sân an toàn mà không phải hủy tay từng lịch.
  - Người chơi: chỉ thấy sân đủ điều kiện đặt; không mất lịch đã xác nhận vì chủ sân đổi giờ; nếu sân đóng thì được báo và hoàn đủ.
  - Nền tảng: không có booking nằm ngoài giờ mở hoặc thiếu giá; mọi khoản hoàn do ngừng hoạt động đều ghi sổ.
- **Tiền điều kiện (Pre-conditions):**
  - Chủ sân đã đăng nhập; hồ sơ chủ sân `Đã duyệt` (UC23).
  - Với thao tác trên cơ sở / sân có sẵn: người thao tác là chủ sở hữu.
- **Hậu điều kiện (Post-conditions):**
  - **Sau khi tạo:** cơ sở có ít nhất một sân con đang hoạt động, có giờ mở, biểu giá và quy tắc đặt →
    cơ sở **xuất hiện trong tìm kiếm** và đặt được (BR-VEN-03).
  - **Sau khi chỉnh lịch / giá:** cấu hình mới được lưu; không booking `Đã xác nhận` hay giữ chỗ còn hạn nào bị đẩy ra ngoài giờ mở.
  - **Sau khi ngừng hoạt động:** sân / cơ sở chuyển chế độ đã chọn; booking bị ảnh hưởng được hủy và hoàn 100% kèm thông báo bắt buộc.
- **Kích hoạt (Trigger):** Chủ sân nhấn **Thêm cơ sở** ở mục Quản lý sân, hoặc mở một cơ sở để chỉnh sửa / ngừng hoạt động.

## 2. Luồng sự kiện chính (Main Success Scenario) — tạo cơ sở mới

1. Chủ sân mở mục **Cơ sở của tôi**, nhấn **Thêm cơ sở**.
2. Hệ thống hiển thị trình tạo cơ sở: thông tin cơ sở, bản đồ chọn vị trí, danh sách sân con, thiết lập lịch và giá.
3. Chủ sân nhập tên, chọn vị trí trên bản đồ (hệ thống điền địa chỉ theo vị trí), chọn tỉnh / thành, tiện ích; có thể tải ảnh cơ sở (không bắt buộc, giao diện cho tối đa 4 ảnh).
4. Chủ sân thêm từng sân con: đặt tên và tải lên **1–5 ảnh** cho mỗi sân.
5. Với mỗi ảnh, hệ thống cấp URL tải lên kho riêng; Web App tải ảnh lên R2 và giữ lại `objectKey`.
6. Chủ sân chọn **thiết lập chung** cho mọi sân (hoặc riêng từng sân): các ngày trong tuần, giờ mở, giờ đóng, giá mỗi giờ, ngày bắt đầu áp dụng giá; nhấn **Lưu**.
7. Hệ thống kiểm tra hồ sơ chủ sân đã duyệt, đủ tên, địa chỉ, tọa độ; tạo cơ sở.
8. Với từng sân con, hệ thống lần lượt:
   - 8.1 tạo sân con kèm ảnh (tên không trùng trong cơ sở);
   - 8.2 lưu giờ hoạt động theo ngày (mỗi ngày một khung, giờ đóng sau giờ mở);
   - 8.3 lưu biểu giá theo ngày, kiểm khung giá không chồng nhau và **phủ kín giờ hoạt động**, giá là số nguyên dương, ngày hiệu lực không ở quá khứ;
   - 8.4 lưu quy tắc đặt sân mặc định (bước 30 phút, tối thiểu 60 phút, tối đa theo giờ mở).
9. Hệ thống báo đã tạo cơ sở và cấu hình hoàn chỉnh *n* sân con. Thiết lập chung chỉ là thao tác hàng loạt: cấu hình vẫn lưu riêng vào từng sân (D49).
10. Cơ sở đủ điều kiện BR-VEN-03 nên xuất hiện trong tìm kiếm của người chơi (UC09).

## 3. Các luồng nhánh & Ngoại lệ (Extensions)

- **3a. Chưa chọn vị trí hoặc thiếu tên, địa chỉ:** giao diện báo thiếu; nếu gọi API, hệ thống từ chối (`MISSING_FIELDS`, `MISSING_COORDINATES`).
- **4a. Sân con không có ảnh hoặc quá 5 ảnh:** hệ thống từ chối (`COURT_IMAGES_REQUIRED`); ảnh không hợp lệ (`INVALID_COURT_IMAGE`).
- **5a. Ảnh tải lên lỗi:** giao diện hiển thị ảnh lỗi, chưa cho lưu tới khi ảnh tải xong hoặc bị bỏ.
- **7a. Hồ sơ chủ sân không còn `Đã duyệt`:** hệ thống từ chối (`PROVIDER_NOT_APPROVED`).
- **8a. Một bước cấu hình sân con lỗi sau khi cơ sở đã tạo:**
  - 8a1. Hệ thống dừng, báo "Cơ sở đã được tạo nhưng cấu hình sân con chưa hoàn tất", kèm lý do.
  - 8a2. Chủ sân mở cơ sở vừa tạo để bổ sung phần còn thiếu (xem G1). Cơ sở chưa đủ điều kiện thì chưa hiện trong tìm kiếm.
- **8.1a. Tên sân trùng:** `DUPLICATE_COURT_NAME`. **8.2a. Giờ sai hoặc trùng ngày:** `INVALID_HOURS`, `DUPLICATE_WEEKDAY`.
- **8.3a. Biểu giá sai:** `INVALID_PRICE`, `INVALID_WINDOW`, `OVERLAPPING_WINDOWS`, `PRICING_GAP` (có đoạn giờ mở chưa có giá), `EFFECTIVE_FROM_IN_PAST`.
- **8.4a. Quy tắc đặt sai:** `MIN_GREATER_THAN_MAX`, `MIN_NOT_MULTIPLE_OF_STEP`.

**Chỉnh sửa cơ sở đã có** (từ bước 1, chủ sân mở một cơ sở):

- **E1. Sửa thông tin cơ sở:** lưu tên, địa chỉ, vị trí, tiện ích; cơ sở chưa có tỉnh / thành thì phải chọn trước khi lưu (`MISSING_PROVINCE`). Không phải chủ sở hữu: `FORBIDDEN_NOT_OWNER`.
- **E2. Thêm / sửa sân con:** đổi tên, thay ảnh (1–5). Cơ sở đang ngừng hoạt động thì không thêm sân (`VENUE_SHUTTING_DOWN`).
- **E3. Thu hẹp giờ hoạt động** (D5 — chặn cứng):
  - E3a. Còn booking `Đã xác nhận` trong tương lai nằm ngoài giờ mới → từ chối (`BLOCKED_BY_FUTURE_BOOKINGS`), trả danh sách booking vướng.
  - E3b. Còn giữ chỗ chưa hết hạn ở khung bị bỏ → từ chối (`BLOCKED_BY_ACTIVE_HOLD`), báo giờ thử lại.
- **E4. Khóa lịch một ngày hoặc một khung giờ** (ngày nghỉ, bảo trì):
  - Ngày đã qua: `CLOSURE_IN_PAST`; khung không theo bước của quy tắc đặt: `INVALID_CLOSURE_RANGE`; trùng khung khóa khác: `CLOSURE_OVERLAP`.
  - Khung khóa trùng booking đã xác nhận hoặc giữ chỗ còn hạn → chặn như E3a / E3b. Gỡ khung khóa không tồn tại: `CLOSURE_NOT_FOUND`.
- **E5. Đổi biểu giá / quy tắc đặt:** kiểm như 8.3a, 8.4a. Booking đã tạo giữ giá đã chụp (`priceSnapshot`), không bị ảnh hưởng.
- **E6. Ngừng hoạt động sân con hoặc cả cơ sở (D55):**
  - E6.1. Chủ sân nhấn **Ngừng hoạt động**, chọn một trong ba chế độ:
    1. **Ngừng nhận lịch mới** (`winding_down`): vẫn phục vụ hết booking và giữ chỗ hiện có; không nhận lịch mới.
    2. **Đóng cửa từ ngày đã chọn** (`scheduled_close`): đóng từ 00:00 ngày đó (giờ Việt Nam); hủy và hoàn 100% booking kết thúc sau thời điểm đó.
    3. **Ngừng ngay do sự cố** (`emergency`): bắt buộc nhập lý do; hủy và hoàn 100% mọi booking chưa kết thúc, kể cả ca đang diễn ra; sân chuyển ngừng hoạt động ngay.
  - E6.2. Hệ thống tính **xem trước tác động**: số booking, giữ chỗ bị ảnh hưởng và tổng tiền hoàn dự kiến (hỏi finance-service số tiền đã thanh toán).
  - E6.3. Chủ sân xác nhận. Hệ thống kiểm lại ảnh hưởng không đổi so với lúc xem trước, rồi trong một giao dịch: ghi kế hoạch ngừng hoạt động, danh sách booking cần hủy, nhả giữ chỗ bị ảnh hưởng (emergency: tắt sân ngay); ghi nhận lịch sử chuyển chế độ.
  - E6.4. Hệ thống hủy từng booking bị ảnh hưởng theo lô: phát `BookingCancelled` (hoàn 100%, cơ chế hoàn ở UC10), kèo gắn với booking được xử lý theo luồng hủy kèo; gửi **thông báo bắt buộc** cho người chơi.
  - E6.5. Bộ hẹn giờ chuyển sân sang `Ngừng hoạt động`: `scheduled_close` khi tới thời điểm đóng; `winding_down` khi không còn booking và giữ chỗ chưa kết thúc.
  - E6a. Đã ở chế độ sự cố mà chọn chế độ khác: `SHUTDOWN_MODE_FINAL`.
  - E6b. Thiếu lý do sự cố / ngày đóng / ngày đóng ở quá khứ: `SHUTDOWN_REASON_REQUIRED`, `CLOSE_DATE_REQUIRED`, `INVALID_CLOSE_DATE`, `CLOSE_DATE_IN_PAST`.
  - E6c. Không tính được tiền hoàn dự kiến: `FINANCE_PREVIEW_UNAVAILABLE` (503), thử lại sau.
  - E6d. Lịch đặt thay đổi giữa xem trước và xác nhận: `SHUTDOWN_PREVIEW_CHANGED`, phải xem lại.
- **E7. Kích hoạt lại sau khi ngừng hoạt động:**
  - E7.1. Chỉ được khi sân / cơ sở đã ở `Ngừng hoạt động` và đã hủy xong mọi booking bị ảnh hưởng.
  - E7.2. Hệ thống kết thúc kế hoạch ngừng hoạt động, bật lại các sân con đang hoạt động trước đó (trừ sân còn nằm trong kế hoạch ngừng khác).
  - E7a. Chưa ở trạng thái ngừng hoạt động: `SHUTDOWN_NOT_INACTIVE`; còn đang hủy lịch: `SHUTDOWN_CANCELLATION_IN_PROGRESS`; không có kế hoạch: `SHUTDOWN_NOT_FOUND`.
  - E7b. Bật lại sân bằng thao tác kích hoạt thường khi sân đang thuộc kế hoạch ngừng: `SHUTDOWN_REACTIVATION_REQUIRED`.

## 4. Ma trận lỗi

| Mã lỗi | HTTP | Thông báo hiển thị (rút gọn) | Hướng xử lý |
|---|---|---|---|
| `PROVIDER_NOT_APPROVED` | 403 | Hồ sơ nhà cung cấp chưa được duyệt. | Hoàn tất UC23. |
| `FORBIDDEN_NOT_OWNER` | 403 | Không phải chủ sở hữu cơ sở / sân này. | Dùng đúng tài khoản. |
| `MISSING_FIELDS` / `MISSING_COORDINATES` / `MISSING_PROVINCE` | 400 | Thiếu tên, địa chỉ, tọa độ hoặc tỉnh / thành. | Bổ sung thông tin. |
| `COURT_IMAGES_REQUIRED` / `INVALID_COURT_IMAGE` | 400 | Mỗi sân con cần từ 1 đến 5 ảnh. | Tải lại ảnh. |
| `COURT_NAME_REQUIRED` / `DUPLICATE_COURT_NAME` | 400 / 409 | Tên sân trống hoặc đã tồn tại. | Đặt tên khác. |
| `VENUE_SHUTTING_DOWN` | 409 | Cơ sở đang ngừng hoạt động. | Kích hoạt lại trước. |
| `INVALID_HOURS` / `DUPLICATE_WEEKDAY` | 400 | Giờ đóng phải sau giờ mở; mỗi ngày một khung. | Sửa giờ. |
| `BLOCKED_BY_FUTURE_BOOKINGS` | 409 | Còn *n* lượt đặt đã xác nhận bị ảnh hưởng. | Hủy các lượt đó (UC25) hoặc dùng ngừng hoạt động. |
| `BLOCKED_BY_ACTIVE_HOLD` | 409 | Còn giữ chỗ chưa hết hạn, thử lại sau HH:MM. | Đợi giữ chỗ hết hạn. |
| `CLOSURE_IN_PAST` / `INVALID_CLOSURE_RANGE` / `CLOSURE_OVERLAP` / `CLOSURE_NOT_FOUND` | 400 / 409 / 404 | Khung khóa lịch không hợp lệ. | Chọn lại khung. |
| `INVALID_PRICE` / `INVALID_WINDOW` / `EFFECTIVE_FROM_IN_PAST` | 400 | Biểu giá không hợp lệ. | Sửa giá / khung / ngày. |
| `OVERLAPPING_WINDOWS` / `PRICING_GAP` | 409 / 400 | Khung giá chồng lấn hoặc còn giờ mở chưa có giá. | Phủ kín giờ mở, không chồng nhau. |
| `MIN_GREATER_THAN_MAX` / `MIN_NOT_MULTIPLE_OF_STEP` | 400 | Quy tắc đặt sân không hợp lệ. | Sửa bước / thời lượng. |
| `SHUTDOWN_MODE_FINAL` | 409 | Sân đã ngừng do sự cố. | Kích hoạt lại khi phục vụ được. |
| `SHUTDOWN_REASON_REQUIRED` / `CLOSE_DATE_REQUIRED` / `INVALID_CLOSE_DATE` / `CLOSE_DATE_IN_PAST` | 400 | Thiếu lý do hoặc ngày đóng không hợp lệ. | Nhập lại. |
| `FINANCE_PREVIEW_UNAVAILABLE` | 503 | Chưa thể tính tổng tiền hoàn. | Thử lại. |
| `SHUTDOWN_PREVIEW_CHANGED` | 409 | Lịch đặt đã thay đổi. | Xem lại ảnh hưởng rồi xác nhận. |
| `SHUTDOWN_NOT_INACTIVE` / `SHUTDOWN_CANCELLATION_IN_PROGRESS` / `SHUTDOWN_NOT_FOUND` / `SHUTDOWN_REACTIVATION_REQUIRED` | 409 / 404 | Chưa thể kích hoạt lại. | Đợi hệ thống xử lý xong. |

## 5. Quy tắc nghiệp vụ liên quan

| Mã | Quy tắc | Trạng thái áp dụng |
|---|---|---|
| BR-VEN-02 | Chỉ hồ sơ chủ sân `Đã duyệt` mới tạo, sửa cơ sở, sân con, lịch, giá, quy tắc. | Bước 7, 8 |
| BR-VEN-03 | Cơ sở hiện trong tìm kiếm khi hồ sơ chủ sân `Đã duyệt` (tài khoản bị khóa thì hồ sơ chuyển `Tạm ngưng`, xem UC23) và có ít nhất một sân con đang hoạt động có giờ mở và biểu giá. | Bước 10 |
| D49 | Mỗi sân con có lịch, giá, quy tắc đặt và **1–5 ảnh riêng**; thiết lập chung chỉ là thao tác hàng loạt. | Bước 4, 6, 9 |
| VEN-06 | Biểu giá theo ngày trong tuần, khung không chồng nhau, phủ kín giờ hoạt động, giá nguyên dương; có ngày hiệu lực. | 8.3, E5 |
| BR-VEN-10 | Quy tắc đặt: bước, thời lượng tối thiểu, tối đa; tối thiểu là bội của bước. Chưa có quy tắc thì không chặn thời lượng. | 8.4, E5 |
| D5 | Không lưu thay đổi giờ / ngày khóa nếu khoảng bị ảnh hưởng còn booking `Đã xác nhận` tương lai hoặc giữ chỗ còn hạn; liệt kê các mục vướng. | E3, E4 |
| D55 | Ngừng hoạt động theo 3 chế độ; booking đã hủy không phục hồi; sự cố là chế độ cuối; thông báo hủy / hoàn bắt buộc; thay D5 **chỉ** cho thao tác ngừng hoạt động. | E6, E7 |
| — | Đổi giá không ảnh hưởng booking đã tạo (giá được chụp lúc tạo booking). | E5 |

Chuyển trạng thái kế hoạch ngừng hoạt động (sân hoặc cơ sở):

| Trạng thái hiện tại | Sự kiện kích hoạt | Điều kiện | Trạng thái tiếp theo | Vai trò thực hiện |
|---|---|---|---|---|
| Đang hoạt động | Xác nhận `winding_down` | Xem trước không đổi | Ngừng nhận lịch mới | Chủ sân |
| Đang hoạt động | Xác nhận `scheduled_close` | Ngày đóng ở tương lai | Đóng theo lịch | Chủ sân |
| Đang hoạt động / Ngừng nhận lịch mới / Đóng theo lịch | Xác nhận `emergency` | Có lý do | Ngừng hoạt động (ngay) | Chủ sân |
| Ngừng nhận lịch mới / Đóng theo lịch | Xác nhận chế độ khác (không phải sự cố) | Xem trước không đổi | Chế độ mới | Chủ sân |
| Ngừng nhận lịch mới | Hết booking và giữ chỗ chưa kết thúc | — | Ngừng hoạt động | Bộ hẹn giờ |
| Đóng theo lịch | Tới thời điểm đóng | — | Ngừng hoạt động | Bộ hẹn giờ |
| Ngừng hoạt động | Kích hoạt lại | Đã hủy xong booking bị ảnh hưởng | Đang hoạt động | Chủ sân |
| Ngừng hoạt động (sự cố) | Chọn chế độ khác | — | (từ chối `SHUTDOWN_MODE_FINAL`) | — |

## 6. Giới hạn hiện tại

G1–G4 **suy ra từ code, chưa tái hiện trên môi trường chạy**.

| Mã | Giới hạn | Nguồn |
|---|---|---|
| G1 | Trình tạo cơ sở gọi từng API lần lượt (tạo cơ sở → từng sân → giờ → giá → quy tắc), không gói trong một giao dịch; lỗi giữa chừng để lại cơ sở cấu hình dở, chủ sân phải tự bổ sung. | `ManageVenuesPage.tsx:156–186` |
| G2 | Trình tạo chỉ hỗ trợ một mức giá mỗi giờ cho cả ngày và quy tắc đặt mặc định (30 / 60 phút); giá theo khung giờ và quy tắc riêng phải chỉnh sau ở trang chi tiết. | `ManageVenuesPage.tsx:29–30, 173–177` |
| G3 | Chuyển chế độ ngừng hoạt động: code cho phép mọi hướng trừ rời khỏi sự cố (`canTransitionShutdown`), kể cả từ "Đóng theo lịch" về "Ngừng nhận lịch mới"; D55 ghi "chuyển theo hướng an toàn" nhưng không liệt kê cụ thể. Đặc tả mô tả theo code. | `operationalShutdownPolicy.ts:5` |
| G4 | API tạm ngưng sân / cơ sở kiểu cũ (`POST …/deactivate`, chặn theo D5) vẫn còn nhưng không màn hình nào gọi; giao diện dùng hộp thoại ngừng hoạt động 3 chế độ. API `activate` vẫn được dùng. | `venues.ts`, `OperationalShutdownDialog.tsx` |
