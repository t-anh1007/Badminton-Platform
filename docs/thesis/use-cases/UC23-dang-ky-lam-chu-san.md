---
type: use-case-spec
level: A
format: cockburn (OpenBA-Kit rules/06, _templates/26)
status: draft-for-po-review
updated: 2026-11-05
source:
  - docs/product/specs/venue-scheduling.md (VEN-01, VEN-02; BR-VEN-01, BR-VEN-02), decision-log.md (D3, D25)
  - services/venue-booking-service/src/routes/providers.ts (POST /, GET /me, GET /?status, POST /:id/approve, POST /:id/reject)
  - services/venue-booking-service/src/domain/provider.ts (registerProvider, approveProvider, rejectProvider)
  - services/venue-booking-service/src/lib/eventConsumer.ts (handleAccountLocked)
  - services/account-service/src/domain/providerRole.ts (grantProviderRole), domain/session.ts (EMAIL_NOT_VERIFIED)
  - services/finance-service/src/domain/walletProvisioning.ts (handleProviderApproved)
  - apps/web/src/pages/ProviderOnboardingPage.tsx, apps/web/src/pages/admin/AdminProvidersPage.tsx
---

# UC23 — Đăng ký làm chủ sân (kèm UC29 Duyệt / từ chối hồ sơ chủ sân)

## 1. Thông tin chung

- **Use Case ID:** UC23 (kèm UC29)
- **Tên Use Case:** Đăng ký làm chủ sân
- **Phạm vi (Scope):** Web App, các dịch vụ venue-booking, account, finance
- **Cấp độ (Level):** Sea Level (mục tiêu người dùng)
- **Tác nhân chính (Primary Actor):** Người chơi (nộp hồ sơ); Admin (xét duyệt)
- **Tác nhân hệ thống:** account-service (cấp vai trò), finance-service (tạo ví kinh doanh)
- **Các bên liên quan & Kỳ vọng:**
  - Người chơi: nộp hồ sơ một lần, biết trạng thái và lý do nếu bị từ chối, được vào khu vực quản lý sân sau khi duyệt.
  - Admin: chỉ cấp quyền bán sân cho hồ sơ đã xem xét; quyết định từ chối có lý do.
  - Nền tảng: mỗi tài khoản tối đa một hồ sơ; vai trò và ví được cấp đúng một lần.
- **Tiền điều kiện (Pre-conditions):**
  - Người chơi đã đăng nhập; tài khoản chưa xác minh email không đăng nhập được nên không tới được use case này.
  - Tài khoản chưa có hồ sơ chủ sân, hoặc hồ sơ đang ở trạng thái `Bị từ chối`.
  - Với phần xét duyệt: Admin đã đăng nhập, có hồ sơ `Chờ duyệt`.
- **Hậu điều kiện (Post-conditions):**
  - **Sau khi nộp:** hồ sơ `Chờ duyệt` có mã `NCC-…`, xuất hiện trong hàng chờ của Admin.
  - **Sau khi duyệt:** hồ sơ `Đã duyệt`; tài khoản có thêm vai Chủ sân và vẫn giữ vai Người chơi; có ví kinh doanh số dư 0; người nộp nhận thông báo.
  - **Sau khi từ chối:** hồ sơ `Bị từ chối`, lưu lý do; người nộp nhận thông báo và được nộp lại.
- **Kích hoạt (Trigger):** Người chơi nhấn **Gửi hồ sơ** ở trang Hợp tác chủ sân; Admin nhấn **Duyệt** hoặc **Từ chối** trên một hồ sơ.

## 2. Luồng sự kiện chính (Main Success Scenario)

1. Người chơi mở trang Hợp tác chủ sân.
2. Hệ thống tải hồ sơ của tài khoản; chưa có hồ sơ thì hiển thị biểu mẫu gồm tên tổ chức và thông tin liên hệ.
3. Người chơi nhập tên tổ chức, thông tin liên hệ, nhấn **Gửi hồ sơ**.
4. Hệ thống kiểm tra dữ liệu và kiểm tra tài khoản chưa có hồ sơ.
5. Hệ thống tạo hồ sơ `Chờ duyệt` kèm mã `NCC-…`, ghi thông báo cho Admin vào outbox trong cùng giao dịch.
6. Hệ thống hiển thị "Hồ sơ đang chờ duyệt", tự tải lại trạng thái mỗi 30 giây khi trang đang mở.
7. Admin mở mục **Duyệt chủ sân**, từ menu hoặc từ thông báo.
8. Hệ thống liệt kê các hồ sơ `Chờ duyệt`.
9. Admin chọn một hồ sơ, xem thông tin khai báo, nhấn **Duyệt**.
10. Hệ thống kiểm tra hồ sơ còn `Chờ duyệt`, chuyển sang `Đã duyệt`, ghi thời điểm quyết định; ghi sự kiện `ProviderApproved` và thông báo cho người nộp vào outbox trong cùng giao dịch.
11. finance-service nhận `ProviderApproved`, tạo ví kinh doanh số dư 0.
12. account-service nhận `ProviderApproved`, cộng thêm vai Chủ sân cho tài khoản.
13. Khi Người chơi mở lại trang, hệ thống thấy hồ sơ `Đã duyệt`, làm mới phiên đăng nhập và chuyển sang ngữ cảnh Chủ sân; người dùng vào được khu vực quản lý sân để thực hiện UC24.

## 3. Các luồng nhánh & Ngoại lệ (Extensions)

- **1a. Khách chưa đăng nhập:**
  - 1a1. Hệ thống hiển thị trang giới thiệu hợp tác và nút **Đăng nhập để đăng ký**.
  - 1a2. Sau khi đăng nhập, use case tiếp tục từ bước 2.
- **2a. Hồ sơ đang `Chờ duyệt`:** hệ thống chuyển tới bước 6.
- **2b. Hồ sơ đã `Đã duyệt`:** hệ thống chuyển tới bước 13.
- **2c. Hồ sơ `Bị từ chối`:**
  - 2c1. Hệ thống hiển thị lý do từ chối và nút **Nộp lại hồ sơ**.
  - 2c2. Người chơi nhấn **Nộp lại hồ sơ**, hệ thống mở biểu mẫu trống, tiếp tục từ bước 3.
  - 2c3. Ở bước 5, hệ thống cập nhật chính hồ sơ đó về `Chờ duyệt`, xóa lý do cũ, không tạo bản ghi mới (xem G1).
- **2d. Hồ sơ `Tạm ngưng`:** hệ thống hiển thị "Hồ sơ đang tạm ngưng", hướng dẫn liên hệ hỗ trợ. Use case kết thúc.
- **3a. Bỏ trống tên tổ chức hoặc thông tin liên hệ:** giao diện báo cần nhập đủ, không gửi yêu cầu.
- **4a. Dữ liệu không hợp lệ:** hệ thống từ chối (`VALIDATION_ERROR`). Use case quay lại bước 3.
- **4b. Tài khoản đã có hồ sơ `Chờ duyệt`, `Đã duyệt` hoặc `Tạm ngưng`:** hệ thống từ chối (`PROVIDER_PROFILE_EXISTS`), không tạo bản ghi thứ hai.
- **9a. Admin từ chối hồ sơ:**
  - 9a1. Admin nhập lý do, nhấn **Từ chối**.
  - 9a2. Hệ thống kiểm tra hồ sơ còn `Chờ duyệt`, chuyển sang `Bị từ chối`, lưu lý do và thời điểm, ghi thông báo cho người nộp vào outbox.
  - 9a3. Người nộp thấy lý do ở bước 2c. Use case kết thúc.
- **9b. Admin nhấn Từ chối khi chưa nhập lý do:** giao diện báo cần nhập lý do; nếu gọi trực tiếp API, hệ thống từ chối (`REASON_REQUIRED`). Trạng thái không đổi.
- **9c. Người gọi không có vai Admin:** hệ thống từ chối (`FORBIDDEN`).
- **10a. Hồ sơ không còn `Chờ duyệt`:** hệ thống từ chối (`NOT_PENDING`), không ghi đè quyết định trước.
- **11a, 12a. Sự kiện `ProviderApproved` được gửi lại:** hệ thống bỏ qua nhờ bảng sự kiện đã xử lý; vai trò và ví không bị tạo trùng.
- **13a. Vai Chủ sân chưa có trong phiên** (bước 12 chạy bất đồng bộ, có thể chưa xong):
  - 13a1. Hệ thống báo vai trò mới chưa sẵn sàng, đề nghị đăng nhập lại rồi thử lại.
  - 13a2. Người chơi nhấn **Làm mới phiên để chuyển vai trò** hoặc đăng nhập lại, tiếp tục bước 13.
- **Sau bước 13, Admin khóa tài khoản chủ sân (UC28):** hệ thống nhận `AccountLocked`, chuyển hồ sơ `Đã duyệt` sang `Tạm ngưng`. Khi mở khóa, hồ sơ bị tạm ngưng do khóa tài khoản trở lại `Đã duyệt`.

## 4. Ma trận lỗi

| Mã lỗi | HTTP | Thông báo hiển thị | Hướng xử lý |
|---|---|---|---|
| `VALIDATION_ERROR` | 400 | Dữ liệu gửi lên không hợp lệ. | Sửa dữ liệu rồi gửi lại. |
| `PROVIDER_PROFILE_EXISTS` | 409 | Bạn đã có hồ sơ nhà cung cấp ở trạng thái "…". | Tải lại trang để xem trạng thái hồ sơ. |
| `REASON_REQUIRED` | 400 | Phải nhập lý do khi từ chối hồ sơ. | Admin nhập lý do. |
| `NOT_PENDING` | 409 | Hồ sơ hiện ở trạng thái "…", không phải "pending". | Admin tải lại hàng chờ. |
| `FORBIDDEN` | 403 | Không đủ quyền. | Dùng tài khoản Admin. |
| `EMAIL_NOT_VERIFIED` | 403 | Tài khoản chưa xác minh email. | Trả về khi đăng nhập; xác minh email trước. |

## 5. Quy tắc nghiệp vụ liên quan

| Mã | Quy tắc | Trạng thái áp dụng |
|---|---|---|
| BR-VEN-01 | Một tài khoản có tối đa một hồ sơ chủ sân; nộp lại dùng chính hồ sơ cũ. | Bước 4, 2c3 |
| BR-VEN-02 | Chỉ hồ sơ `Đã duyệt` mới tạo, sửa được cơ sở, sân con, giờ hoạt động, biểu giá, quy tắc đặt sân. | Sau bước 13 (UC24) |
| D3 | Vai trò là tập hợp: người dùng luôn giữ vai Người chơi, vai Chủ sân được cộng thêm. Ví cá nhân và ví kinh doanh là hai ví riêng. | Bước 11, 12 |
| D25 | Ví kinh doanh và vai Chủ sân được tạo qua sự kiện `ProviderApproved`; mỗi dịch vụ tự xử lý phần dữ liệu của mình. | Bước 10–12 |
| VEN-02 | Từ chối bắt buộc có lý do; hồ sơ bị từ chối được nộp lại. | 9a, 2c |

Chuyển trạng thái hồ sơ:

| Trạng thái hiện tại | Sự kiện kích hoạt | Điều kiện | Trạng thái tiếp theo | Vai trò thực hiện |
|---|---|---|---|---|
| (chưa có) | Gửi hồ sơ | Tài khoản chưa có hồ sơ | `pending` | Người chơi |
| `pending` | Duyệt | Hồ sơ còn `pending` | `approved` | Admin |
| `pending` | Từ chối | Có lý do | `rejected` | Admin |
| `rejected` | Nộp lại | Dữ liệu hợp lệ | `pending` | Người chơi |
| `approved` | `AccountLocked` (khóa) | Hồ sơ `approved` | `suspended` | Hệ thống |
| `suspended` | `AccountLocked` (mở khóa) | Tạm ngưng do khóa tài khoản | `approved` | Hệ thống |

## 6. Giới hạn hiện tại

G1–G5 **suy ra từ code, chưa tái hiện trên môi trường chạy**; G6 lấy từ spec.

| Mã | Giới hạn | Nguồn |
|---|---|---|
| G1 | Nộp lại hồ sơ không gửi thông báo cho Admin như lần nộp đầu; hồ sơ vẫn xuất hiện trong hàng chờ. | `provider.ts:54` |
| G2 | Hệ thống lưu thời điểm quyết định nhưng **không lưu Admin nào đã quyết định** (cột `decidedByUserId` có sẵn, chưa được ghi), trong khi VEN-02 dẫn BR-ACC-11 về ghi vết. | `provider.ts:100`, `provider.ts:132` |
| G3 | VEN-01 có trường "mô tả ngắn" nhưng biểu mẫu và API không có. Biểu mẫu chỉ gửi một ô liên hệ tự do, nên cột Điện thoại và Email ở hàng chờ Admin hiển thị trống; nội dung nằm ở mục Ghi chú khi mở hồ sơ. | `ProviderOnboardingPage.tsx:76`, `AdminProvidersPage.tsx:28` |
| G4 | Duyệt và từ chối kiểm trạng thái **trước** giao dịch, không khóa bản ghi; hai Admin thao tác cùng lúc có thể cùng qua bước kiểm. | `provider.ts:88`, `provider.ts:120` |
| G5 | Mã hồ sơ không tồn tại trả lỗi 500 `INTERNAL_ERROR` thay vì 404. | `provider.ts:88`, `routes/handler.ts` |
| G6 | Theo spec, hồ sơ chỉ gồm thông tin khai báo: không tải giấy tờ, không thẩm định thực địa (ngoài phạm vi VEN-01). | `venue-scheduling.md:88` |
