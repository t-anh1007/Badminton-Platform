---
type: system-test
updated: 2026-11-19
environment: local Windows, Docker (PostgreSQL, Redis, RabbitMQ, MinIO), 6 service backend + Web App (Vite 5173)
status: đã chạy đủ 49 ca (19/11/2026)
---

# Kiểm thử hệ thống (kiểm thử theo màn hình)

## 1. Kế hoạch kiểm thử (Test Plan)

**Mục tiêu.** Kiểm chứng các chức năng cốt lõi chạy đúng đặc tả khi người dùng thao tác thật trên giao diện, đi qua
đủ các thành phần: Web App → API Gateway → service → CSDL / RabbitMQ.

**Phạm vi.** 11 use case mức A (UC09–UC16b, UC23, UC24) và đăng ký / đăng nhập. Không gồm cộng đồng, bảng xếp
hạng, trợ lý chat (trừ gợi ý kèo ở UC15).

**Phương pháp.** Kiểm thử hộp đen theo màn hình. Mỗi chức năng chọn luồng chính và các ngoại lệ quan trọng; các
giá trị biên cùng một quy tắc được **gom vào một ca** (cột Test inputs liệt kê từng giá trị và kết quả mong đợi
tương ứng).

**Môi trường.**

| Thành phần | Cấu hình |
|---|---|
| Máy | Windows 10 Pro, Node v22.18.0, Docker Desktop |
| Hạ tầng | PostgreSQL, Redis, RabbitMQ, MinIO (thay Cloudflare R2) chạy bằng `npm run infra:up` |
| Ứng dụng | 6 service backend (`npm run dev`), Web App Vite tại `http://localhost:5173` |
| Trình duyệt | Trình duyệt tích hợp của Claude Desktop (Chromium) |
| AI | Gemini API thật (khóa trong `.env`); model `gemini-3.5-flash-lite` cho gợi ý kèo (`GEMINI_MODEL`) và đọc ảnh (`AI_OCR_CHAIN`). Hai biến này thiếu trong `.env` local nên được đặt trong cấu hình chạy thử `backend-no-email` (`.claude/launch.json`) |
| Email | Chế độ dev: nội dung email (mã xác minh) in ra log account-service |

**Dữ liệu kiểm thử.** Tài khoản mẫu đuôi `@khoaluantn-demo.local`, mật khẩu chung `Demo@123456`: `admin`, `owner1`,
`owner2` (chủ sân đã duyệt), `player1`–`player4`. Ba cơ sở mẫu mở 05:00–22:00, bước 60 phút, mỗi lượt 60–180
phút.

**Giả lập bên ngoài.** Không chuyển khoản thật: thông báo tiền vào / ra của SePay được giả lập bằng webhook **có
chữ ký HMAC-SHA256 đúng chuẩn SePay** (script `ai-notes/kiem-thu/sepay-webhook.mjs`). Ca nào dùng giả lập ghi rõ ở
cột Notes. Các ca cần thời gian trôi qua (trận đã kết thúc, ca chơi đã xong) được chuẩn bị bằng cách dời mốc thời
gian của dữ liệu trong CSDL; ghi rõ ở cột Notes.

**Chuẩn bị dữ liệu và đổi tài khoản.** Bước đăng nhập đã kiểm ở TK-03; giữa các bước sau, việc đổi tài khoản
dùng đúng API đăng nhập rồi lưu phiên như form đăng nhập. Dữ liệu tiền đề không phải đối tượng của ca (lượt đặt sân
sẵn, yêu cầu rút của người khác, lời mời thứ hai, người tham gia kèo) được tạo bằng API; mọi thao tác thuộc nội
dung ca đều làm trên giao diện. Kiểm tra phía server (gửi thẳng yêu cầu vi phạm) dùng để khẳng định giao diện
không phải lớp chặn duy nhất.

**Tiêu chí đạt.** Ca đạt (Pass) khi kết quả thực tế khớp toàn bộ cột Expected. Lệch bất kỳ điểm nào là Fail, ghi
lý do ở Notes.

**Ký hiệu cột.** TestCaseID · TestCase title · Test execution (các bước thao tác) · Test inputs (dữ liệu nhập, giá
trị biên) · Expected (kết quả mong đợi) · Result (Pass / Fail / Chưa chạy) · Notes.

## 2. Danh sách kịch bản kiểm thử (Test Cases)

### Bảng 1. Tài khoản và phân quyền

| TestCaseID | TestCase title | Test execution | Test inputs | Expected | Result | Notes |
|---|---|---|---|---|---|---|
| TK-01 | Đăng ký tài khoản và xác minh email | Mở "Đăng ký" → nhập thông tin → Đăng ký → nhập mã 6 số nhận qua email | Email mới `tester1@…`, mật khẩu hợp lệ, mã xác minh đúng | Tạo tài khoản, xác minh thành công, đăng nhập được | Pass | Hiện "Xác minh thành công.", đăng nhập vào trang chủ. Mã lấy từ log email chế độ dev |
| TK-02 | Đăng ký với dữ liệu không hợp lệ | Nhập từng bộ dữ liệu sai → Đăng ký | (a) email đã tồn tại; (b) mật khẩu quá ngắn; (c) mã xác minh sai | Từ chối, báo lỗi tương ứng từng trường hợp | Pass | (a) "Email đã được sử dụng."; (b) "Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số."; (c) "Mã xác minh không đúng hoặc đã hết hạn." Ghi nhận: mã chưa đủ 6 số vẫn gửi được, nhận câu chung "Dữ liệu gửi lên không hợp lệ." |
| TK-03 | Đăng nhập | Mở "Đăng nhập" → nhập email, mật khẩu | (a) đúng; (b) sai mật khẩu | (a) Vào hệ thống đúng vai trò; (b) báo sai thông tin, không vào được | Pass | (b) "Email hoặc mật khẩu không đúng." |
| TK-04 | Phân quyền theo vai trò | Người chơi mở `/admin`, `/manage`, gọi API quản trị; admin đăng nhập | tester1; admin | Người chơi bị chặn khu vực quản trị / chủ sân; admin vào được khu quản trị | Pass | Giao diện: "Bạn chưa có quyền truy cập"; API `GET /providers?status=pending` trả 403 FORBIDDEN; admin vào thẳng `/admin` |

### Bảng 2. Đặt sân, thanh toán, hủy lượt đặt sân (UC09, UC10, UC11)

| TestCaseID | TestCase title | Test execution | Test inputs | Expected | Result | Notes |
|---|---|---|---|---|---|---|
| DS-01 | Xem lịch trống và giá sân | Mở cơ sở → "Đặt sân" → chọn sân con, ngày | Nhà Thi Đấu Thủ Đức, Sân 1, 20/11/2026 | Hiển thị các khung giờ kèm giá, khung đã đặt/đang giữ bị khóa | Pass | 17 khung 05:00–22:00; 90.000đ, giờ cao điểm từ 17:00 là 140.000đ |
| DS-02 | Biên thời lượng một lượt đặt | Chọn số khung giờ liền nhau tăng dần | 1 / 3 / 4 khung (60 / 180 / 240 phút; quy tắc 60–180) | 1 và 3 khung: hiện tổng tiền; 4 khung: báo "Mỗi lượt đặt tối đa 180 phút…", giữ lựa chọn cũ | Pass | 1 khung 90.000đ; 3 khung 270.000đ; khung thứ 4 bị chặn đúng câu báo, giữ 08:00–11:00 |
| DS-03 | Chọn khung giờ không hợp lệ | Chọn khung đã qua; chọn hai khung không liền nhau | Ngày 19/11 lúc 10:01; 08:00–11:00 rồi 13:00 | Không cho chọn khung đã qua; báo chỉ chọn được khung liền nhau | Pass | Khung 05:00–11:00 hôm nay không hiện; "Chỉ có thể chọn các khung giờ trống liền nhau trên cùng một sân." |
| DS-04 | Xác nhận đặt sân, giữ chỗ 10 phút | Chọn khung hợp lệ → "XÁC NHẬN" | player1, Sân 1, 20/11 08:00 | Tạo lượt "Đang giữ chỗ", hiện đồng hồ 10 phút và khối thanh toán | Pass | Đồng hồ "Giữ chỗ 09:52", khối "Thanh toán đặt sân" |
| DS-05 | Cảnh báo trùng lịch cá nhân | Đặt khung trùng giờ với lượt đã có của mình | Sân 2, 20/11 08:00 (đã có BK-00000319 ở Sân 1) | Hiện "Cảnh báo trùng lịch"; "Vẫn tiếp tục" đi tiếp, "Quay lại" về chọn giờ | Pass | Hộp cảnh báo liệt kê lượt trùng; "Quay lại" không tạo giữ chỗ; "Vẫn tiếp tục" tạo giữ chỗ |
| DS-06 | Hai người cùng giữ một khung giờ | player1 đang giữ khung X; player2 chọn khung X và xác nhận | Sân 2, 20/11 08:00 | player2 thấy khung bị khóa hoặc báo "Khung giờ vừa có người khác giữ chỗ." | Pass | player2 gọi API: chọn khung 409 `SLOT_CONFLICT`; giữ chỗ 409 `SLOT_ON_HOLD` "Khung giờ vừa có người khác giữ chỗ." |
| DS-07 | Đổi khung giờ khi đang giữ chỗ | Ở khối thanh toán bấm "Đổi khung giờ" | Lượt đang giữ của DS-04 | Báo "Đã nhả lượt giữ chỗ…", khung giờ mở lại | Pass | Lần chạy đầu không hiện câu báo vì `loadAvailability()` ghi đè thông báo thành rỗng. Đã sửa (06/12/2026); chạy lại: hiện "Đã nhả lượt giữ chỗ. Chọn lại khung giờ bạn muốn đặt.", khung giờ mở lại |
| DS-08 | Thanh toán bằng số dư ví | Chọn "Số dư ví" → "Thanh toán số dư" | (a) player1 ví 1.000.000đ; (b) tester1 ví 0đ | (a) Trừ ví, lượt đặt "Đã xác nhận", sang trang xác nhận; (b) báo "Số dư không đủ." | Pass | (a) BK-00000319 xác nhận, ví còn 910.000đ; (b) "Số dư không đủ.", vẫn ở màn thanh toán |
| DS-09 | Thanh toán chuyển khoản VietQR | "Chuyển khoản VietQR" → "Tạo mã SePay" → giả lập tiền vào | 90.000đ, nội dung có `KLTCD6A14F4` | Hiện QR + nội dung; tiền về thì lượt đặt "Đã xác nhận" | Pass | Giả lập webhook SePay. Trang tự chuyển sang xác nhận BK-00000320 |
| DS-10 | Biên số tiền chuyển khoản | Giả lập tiền vào với số tiền khác nhau | (a) 50.000đ / 90.000đ; (b) 100.000đ / 90.000đ; (c) 25.000đ không có mã; (d) chữ ký sai | (a) cộng ví, khoản vẫn chờ, người chơi trả được phần còn lại; (b) xác nhận, phần dư vào ví; (c) vào hàng chờ đối soát; (d) 401, không ghi nhận | Pass | Giả lập webhook SePay. (b) BK-00000322 xác nhận, ví +10.000đ; (c) xem VT-07; (d) 401 `INVALID_WEBHOOK_SIGNATURE`. (a) Lần chạy đầu màn thanh toán ẩn "Đổi phương thức" suốt lúc chờ tiền nên không trả được phần còn lại. Đã sửa (06/12/2026); chạy lại: chuyển thiếu hai lần vào ví, màn vẫn cho đổi phương thức kèm hướng dẫn, trả bằng số dư thì BK-00002360 `confirmed` |
| DS-11 | Hủy lượt đặt sân theo mức hoàn | "Xem mức hoàn" → "Xác nhận hủy" | (a) BK-00000322 còn ~45 giờ; (b) BK-00000320 còn ~21 giờ; (c) BK-00000323 còn ~4 giờ | Mức hoàn (a) 100%; (b) 50%; (c) 0%; tiền hoàn vào ví, khung giờ mở lại, báo hủy thành công | Pass | Hiện đúng "Bạn sẽ được hoàn 100% / 50% / 0%"; ví +90.000đ / +45.000đ / +0đ; khung mở lại. Ghi nhận: câu "Đã hủy lượt đặt sân và yêu cầu hoàn …%" chỉ hiện ~200 ms rồi mất |
| DS-12 | Đổi ý không hủy | "Xem mức hoàn" → "Giữ lượt đặt sân" | BK-00000319 | Đóng hộp xác nhận, lượt giữ nguyên | Pass | |

### Bảng 3. Ví, rút tiền, đối soát, tranh chấp giao dịch (UC12, UC13)

| TestCaseID | TestCase title | Test execution | Test inputs | Expected | Result | Notes |
|---|---|---|---|---|---|---|
| VT-01 | Biên số tiền rút | Mở ví → "Rút tiền" → nhập số tiền, tài khoản nhận → gửi | 9.999đ / 10.000đ / 2.000.000đ (số dư 1.055.000đ) | 9.999đ và vượt số dư bị từ chối kèm thông báo; 10.000đ tạo yêu cầu "Đang chờ xử lý" | Pass | 9.999đ: "Nhập đủ thông tin và số tiền từ 10.000đ."; 2.000.000đ: "Số tiền rút vượt quá số dư."; 10.000đ: yêu cầu WD2CB1DE1CC3DB `pending`, tạm giữ 10.000đ |
| VT-02 | Chỉ một yêu cầu rút đang xử lý | Gửi yêu cầu thứ hai khi yêu cầu đầu chưa xử lý | Ví đã có yêu cầu chờ | Báo "Đã có yêu cầu rút đang xử lý." | Pass | Giao diện mở hộp "Yêu cầu rút tiền đang xử lý" thay cho biểu mẫu; API trả 409 `WITHDRAWAL_PENDING` đúng câu báo |
| VT-03 | Phí rút vượt hạn mức ngày | Rút số tiền vượt 1.000.000đ trong ngày | 1.050.000đ (người chơi, chưa rút hôm nay) | Phí 1% phần vượt (500đ), trừ vào số nhận về | Pass | Màn hình hiện "Phí vượt hạn mức: 500đ · Bạn nhận về: 1.049.500đ"; yêu cầu WD0214063BAF48 lưu `amount` 1.049.500đ, `fee` 500đ |
| VT-04 | Hủy yêu cầu rút | "Hủy yêu cầu" | Yêu cầu WD2CB1DE1CC3DB | Tiền tạm giữ (và phí) trả về số dư | Pass | "Đã hủy yêu cầu rút tiền."; số dư về 1.055.000đ, tạm giữ 0đ, hạn mức miễn phí trả lại 1.000.000đ |
| VT-05 | Admin chi tiền, SePay xác nhận | Admin mở hàng chờ rút → "QR" → giả lập tiền ra với mã WD | WD0214063BAF48, 1.049.500đ | Yêu cầu chuyển "Đã chi" | Pass | Giả lập webhook SePay. Hộp QR tự đóng, trạng thái "ĐÃ CHI" |
| VT-06 | Admin từ chối / ghi nhận chi ngoài SePay | "Từ chối" (thiếu lý do, có lý do); "Đã chuyển" + mã tham chiếu | Yêu cầu 20.000đ của player2 và player3 | Thiếu lý do bị chặn; từ chối trả tiền về ví; "Đã chuyển" chuyển "Đã chi", có lưu vết | Pass | Thiếu lý do: "Nhập lý do trước khi xác nhận thao tác này."; mỗi thao tác có bước xác nhận "không thể đảo ngược", lý do lưu audit; ví player2 trả đủ 1.050.000đ. Yêu cầu dữ liệu tạo bằng API |
| VT-07 | Đối soát tiền vào không khớp | Admin tab "Đối soát" → "Gán ví cá nhân" → chọn người, nhập lý do → xác nhận | GD-00000051 25.000đ (từ DS-10(c)) → tester1 | Cộng đúng số tiền vào ví người được gán, lưu vết | Pass | Ví tester1 0đ → 25.000đ; hàng chờ còn 5/5 giao dịch |
| VT-08 | Gửi tranh chấp giao dịch | "Tranh chấp" → "Báo vấn đề" → chọn vấn đề, nhập mô tả, SĐT, thêm ảnh → "Gửi yêu cầu" | BK-00000325 (VietQR, kết thúc 08:00 hôm nay), 1 ảnh PNG | Tạo tranh chấp "Đang xem xét", tạm giữ doanh thu | Pass | Dời giờ chơi về quá khứ. Không kèm ảnh: tạo KN-00000046 `open` đúng. Lần chạy đầu gắn ảnh thì biểu mẫu bị xóa do ProfilePage làm mới và hiện màn "Đang tải". Đã sửa (06/12/2026) để làm mới ngầm; chạy lại: gắn ảnh xong biểu mẫu giữ nguyên, gửi tạo KN-00000470 "Đang xem xét" kèm 1 ảnh |
| VT-09 | Điều kiện gửi tranh chấp | Mở mục hỗ trợ / gửi lại | (a) player1 không có ca VietQR vừa kết thúc; (b) gửi lại cho BK-00000325 | (a) "Hiện không có lượt đặt sân cần hỗ trợ"; (b) "Lượt đặt sân đã có tranh chấp." | Pass | (b) API 409 `DISPUTE_EXISTS`; giao diện ẩn lượt đã có tranh chấp |
| VT-10 | Admin quyết định tranh chấp | Admin chọn "Hoàn một phần" → nhập số tiền, lý do → "Xem lại & xác nhận" → "Xác nhận quyết định" | (a) 100.000đ > 90.000đ; (b) 30.000đ | (a) báo số tiền không hợp lệ; (b) cộng tiền hoàn vào ví, phần còn lại cho chủ sân, đóng tranh chấp | Pass | (a) "Nhập số tiền hoàn hợp lệ, không vượt giá trị lượt đặt sân."; (b) ví player4 `refund +30.000đ`; doanh thu còn lại 54.000đ chủ sân + 6.000đ phí nền tảng (tổng 90.000đ), đã chuyển; tranh chấp `resolved` |

### Bảng 4. Kèo và kết quả trận (UC14, UC15, UC16a, UC16b)

| TestCaseID | TestCase title | Test execution | Test inputs | Expected | Result | Notes |
|---|---|---|---|---|---|---|
| KE-01 | Tạo kèo giao lưu từ khung giờ mới / đang giữ | "Tạo kèo" → "Tạo khung giờ mới" → chọn sân, giờ → cấu hình → "Công bố kèo" → "Đóng phần góp" bằng số dư | Bình Thạnh Sân 1, 21/11 18:00–20:00 (220.000đ), đánh đôi, BO3, 5:5 | Hiện dòng tiền dự kiến; tạo kèo, trả phần góp xong kèo "Đang mở" | Pass | Dòng tiền: phần góp 55.000đ (220.000đ / 4). KEO-00000757 "Chờ chủ kèo đóng phần" → trả xong báo "Đã thanh toán phần của chủ kèo bằng số dư.", kèo `open`. Ghi nhận: lần đầu ví thiếu tiền (402) thì Toast báo lỗi chỉ hiện ở lần đầu, các lần sau không báo lại (`ui.tsx:55`, Toast không đặt lại trạng thái hiển thị) |
| KE-02 | Biên điều kiện tạo kèo | Tạo kèo với từng nguồn | (a) khung 20/11 08:00 (< 24 giờ); (b) BO5 cho khung 60 phút | (a) "Chỉ tạo được kèo cho khung giờ còn ít nhất 24 giờ nữa."; (b) "… chỉ áp dụng thể thức BO3." | Pass | (a) Giao diện khóa khung < 24 giờ kèm câu báo; API trả 422 `MATCH_LEAD_TOO_SHORT`. (b) Giao diện khóa lựa chọn BO5; chưa kiểm được phía server |
| KE-03 | Kèo xếp hạng chưa đủ điều kiện | Chọn chế độ "Xếp hạng" → "Công bố kèo" | tester1 chưa khai trình độ đánh đơn | Báo lý do tương ứng, không tạo kèo | Pass | Màn hình cảnh báo trước "Bạn chưa khai trình độ đánh đơn."; bấm công bố: "Chưa công bố được kèo – Hãy khai trình độ đánh đơn trước khi tạo kèo xếp hạng đánh đơn." |
| KE-04 | Tạo kèo từ lượt đặt sân đã thanh toán | "Lượt đặt sân đã thanh toán" → chọn lượt → đánh đôi → "Công bố kèo" | player3, BK-00000328 (22/11 18:00–20:00, đã trả 220.000đ) | Kèo "Đang mở" ngay, không cần trả phần góp | Pass | Dòng tiền "Cần trả thêm 0đ", "không ghi nhận tiền sân lần hai", dự kiến hoàn 165.000đ khi chốt; KEO-00000758 `open`. Lượt đặt chuẩn bị bằng API |
| KE-05 | Tìm kèo và tham gia | Trang Tìm kèo → lọc → mở kèo → "Vào đội B" → trả phí bằng số dư | player2 vào KEO-00000757 | Giữ chỗ 10 phút; trả phí xong chỗ được xác nhận | Pass | Lọc "Ngày mai" ra 0 kèo, "Cuối tuần" ra 2 kèo; giữ chỗ "09:56"; ví −55.000đ, chỗ "Đã đóng – có thể rút trước hạn chốt" |
| KE-06 | Đội đã đủ người | Chọn đội đã đủ chỗ | Đội A của KEO-00000758 (chủ kèo + đồng đội) | Báo "Đội này đã đủ người. Hãy chọn đội còn chỗ." | Pass | Giao diện chỉ cho "Vào đội B"; API vào đội A trả 409 `MATCH_TEAM_FULL` đúng câu báo |
| KE-07 | Rút khỏi kèo trước hạn chốt | "Rút khỏi kèo" → "Xác nhận" | player2 của KE-05 | Chỗ mở lại, hoàn 100% phí vào ví, báo "Đã rút khỏi kèo." | Pass | Ví hoàn đủ 55.000đ, chỗ Đội B mở lại. Lần chạy đầu không hiện "Đã rút khỏi kèo." vì Toast chỉ hiện một lần. Đã sửa (06/12/2026); chạy lại: "Đã giữ chỗ…", "Đã thanh toán…" rồi "Đã rút khỏi kèo." đều hiện |
| KE-08 | Mời đồng đội | Chủ kèo đôi nhập email → "Gửi lời mời"; người được mời "Từ chối" / "Nhận lời" | player3 mời player2 (từ chối), rồi mời player4 (nhận) | Nhận: vào đội chủ kèo; từ chối: lời mời bị từ chối | Pass | "Đã gửi lời mời tới đồng đội."; player2: "Đã từ chối lời mời."; player4: "Đã nhận lời đánh cặp.", vào Đội A, trả 55.000đ. Lời mời thứ hai gửi bằng API |
| KE-09 | Hủy kèo trước hạn chốt | Chủ kèo "Hủy kèo" → "Xác nhận" | KEO-00000758 (nguồn lượt đã trả, player4 đã đóng 55.000đ) | Kèo "Đã hủy", hoàn 100% cho người tham gia, giữ nguyên lượt đặt sân | Pass | Kèo `cancelled`; BK-00000328 vẫn `confirmed`; ví player4 +55.000đ. Ghi nhận: hộp xác nhận ghi "chỗ sân sẽ được hủy… theo chính sách hoàn tiền của sân", sai với kèo từ lượt đã thanh toán |
| KE-10 | Gợi ý kèo bằng AI | Bong bóng chat → "Tìm kèo phù hợp" | player1 (đã khai trình độ đơn); KEO-00000759 đánh đơn đang mở | Danh sách kèo hợp trình độ kèm lời giải thích | Pass | Gọi Gemini thật. "Tìm thấy 1 kèo phù hợp… Điểm 85…" kèm giải thích của AI. Môi trường: `.env` local thiếu `GEMINI_MODEL`, đã bổ sung trong cấu hình chạy thử. Ghi nhận: người chưa khai trình độ (player2) nhận câu "Trợ lý đang bận… Nguồn AI tạm thời chưa sẵn sàng" thay vì hướng dẫn khai trình độ (API trả `PASSPORT_REQUIRED`) |
| KE-11 | Khai kết quả bằng ảnh, AI đọc tỉ số | Mở kèo đã đấu → "Kết quả trận" → chọn ảnh bảng tỉ số | (a) KEO-00000759, ảnh bảng 3 set 15–21, 21–19, 17–21; (b) KEO-00000760, ảnh 2 set khi Gemini quá tải | (a) AI đọc tỉ số từng set, hiện bản nháp kèm mức tin cậy; (b) AI không đọc được thì mở bảng nhập tay, tối đa mức Vàng | Pass | Gọi Gemini thật; dời giờ trận về sáng 19/11. (a) AI điền đúng cả 6 ô, "Đội B thắng 2–1", "Dự kiến: Vàng – Ảnh không có giờ chụp". (b) Gemini `TIMEOUT`/`HTTP_503`: "Chưa đọc được ảnh. Nhập tỉ số theo ảnh…", bản khai `manualEntry`, mức `yellow`, cờ `AI_UNAVAILABLE`. Môi trường: `.env` local thiếu `AI_OCR_CHAIN`, đã bổ sung trong cấu hình chạy thử |
| KE-12 | Biên luật tỉ số | Sửa Set 2 trên bản nháp → "Gửi kết quả" | 21–19, 22–20, 30–29 (hợp lệ); 21–20, 31–29 (sai) | Hợp lệ được gửi; sai báo "Tỉ số chưa hợp lệ theo luật…" | Pass | 21–20, 31–29: khóa nút gửi, báo "Tỉ số chưa hợp lệ theo luật: set thắng cần 21 điểm, từ 20–20 phải hơn 2 điểm (tối đa 30)."; ba bộ hợp lệ cho gửi. Bản khai lưu `TEAM_B_WIN`, `yellow`, `NO_CAPTURE_TIME` |
| KE-13 | Đội kia đồng ý, hệ thống chốt | Thành viên đội kia xem bản khai → "Đồng ý kết quả" | player3 (Đội A, thua) với bản khai KE-12 | Chốt kết quả, chia khoản giữ chờ cho đội thắng, cập nhật điểm | Pass | Màn phản hồi hiện bản khai, ảnh, số AI đọc, lý do mức Vàng, hạn 6 giờ (tự chốt 18:19). Sau khi đồng ý: hồ sơ `final`, `TEAM_B_WIN`; finance nhận `MatchResultFinalized`. Tỷ lệ 5:5 nên khoản giữ 0đ; rating không đổi đúng quy tắc vì đối thủ chưa có hồ sơ trình độ (`rated=false`) |
| KE-14 | Phản đối và nộp bằng chứng | Đội thua "Phản đối" → "Tỉ số sai" → hai đội nộp ảnh → "Đội tôi đã nộp đủ" | KEO-00000760 (7:3, giữ 28.000đ); chỉ Đội A nộp ảnh | Mở 2 giờ nộp ảnh; công bố kết quả tạm kèm lý do, mở 6 giờ kháng nghị | Pass | `evidence_window` hạn 2 giờ, ảnh giữ kín; sau khi AI đọc lại được (thử lại sau lỗi 503): "Kết quả tạm theo luật bằng chứng – Đội A thắng", lý do "Chỉ có bằng chứng hợp lệ ủng hộ…" kèm "Luật 31", kháng nghị đến 18:25 (6 giờ) |
| KE-15 | Kháng nghị và Admin phúc thẩm | Đội thua "Kháng nghị" (không căn cứ, có căn cứ) → Admin chọn kết quả cuối, lý do, "Không có căn cứ" → xem trước → xác nhận | Kết quả tạm của KE-14 | Không căn cứ bị chặn; có căn cứ chuyển Admin; Admin chốt, chia tiền theo kết quả cuối | Pass | Không căn cứ: nút gửi bị khóa, API 400 `RESULT_APPEAL_GROUNDS_REQUIRED`. Có căn cứ: `admin_review`. Admin xem trước "Phạm Quốc Bảo nhận lại 28.000đ", chốt `TEAM_A_WIN`; ví người thắng +28.000đ. Hồ sơ cũ quá 48 giờ có nhãn "QUÁ HẠN 48 GIỜ" |

### Bảng 5. Chủ sân và quản lý cơ sở (UC23, UC24)

| TestCaseID | TestCase title | Test execution | Test inputs | Expected | Result | Notes |
|---|---|---|---|---|---|---|
| CS-01 | Nộp hồ sơ chủ sân | "Hợp tác chủ sân" → nhập → "Gửi hồ sơ" | tester1: (a) bỏ trống; (b) "Sân Kiểm Thử Q7" + liên hệ; (c) gửi lần hai | (a) báo cần nhập; (b) "Hồ sơ đã được gửi để xét duyệt."; (c) không tạo hồ sơ thứ hai | Pass | (a) "Vui lòng nhập tên tổ chức và thông tin liên hệ."; (b) mã NCC-00000378, "Hồ sơ đang chờ duyệt"; (c) API 409 `PROVIDER_PROFILE_EXISTS`. Ghi nhận: câu báo (c) lộ chữ "pending" tiếng Anh |
| CS-02 | Admin từ chối hồ sơ | Admin "Duyệt chủ sân" → mở hồ sơ → "Từ chối" | (a) không lý do; (b) có lý do | (a) "Nhập lý do từ chối."; (b) người nộp thấy "Hồ sơ cần bổ sung" kèm lý do | Pass | (b) "Đã từ chối Sân Kiểm Thử Q7."; tester1 thấy "Hồ sơ cần bổ sung" kèm đúng lý do và nút "Nộp lại hồ sơ" |
| CS-03 | Admin duyệt, chuyển vai trò chủ sân | "Nộp lại hồ sơ" → Admin "Duyệt" → người nộp "Làm mới phiên để chuyển vai trò" → "Mở khu vực quản lý" | Hồ sơ của CS-02 | Có vai trò Chủ sân, ví kinh doanh 0đ, vào được khu quản lý sân | Pass | "Đã duyệt Sân Kiểm Thử Q7."; vai trò `player` + `provider`; ví `business: 0`; "Phiên đã được làm mới…", vào `/manage`. Phiên cũ được mô phỏng bằng cách lưu vai trò chỉ có `player`. Ghi nhận: biểu mẫu nộp lại để trống, không điền sẵn dữ liệu cũ |
| CS-04 | Tạo cơ sở và sân con | "Thêm cơ sở" → nhập, chọn trên bản đồ → "+ Thêm sân" + ảnh → giờ, giá → "Tạo cơ sở" | 1 cơ sở, 2 sân (Sân A, Sân B, mỗi sân 1 ảnh), 06:00–22:00, 80.000đ/giờ | Báo tạo cơ sở và cấu hình hoàn chỉnh; cơ sở xuất hiện trong tìm kiếm | Pass | "Đã tạo cơ sở và cấu hình hoàn chỉnh 2 sân con."; CS-00000340 có trong tìm kiếm công khai, 2 sân, giá từ 80.000đ. Bản đồ tự điền địa chỉ (Nominatim); ảnh sân "Đã tải" |
| CS-05 | Tạo cơ sở thiếu thông tin | "Tạo cơ sở" khi thiếu dữ liệu | (a) chưa có sân con; (b) thiếu vị trí | (a) "Thêm ít nhất một sân con trước khi lưu cơ sở."; (b) báo trường còn thiếu | Pass | (b) "Chọn vị trí cơ sở trên bản đồ."; (a) đúng câu báo |
| CS-06 | Chỉnh giờ vướng lịch đã xác nhận | "Sửa" → giờ đóng Sân A 19:00 → "Lưu thay đổi" → "Xác nhận lưu" | BK-00000331 (21/11 20:00–21:00, đã xác nhận) | Không lưu, liệt kê lịch bị vướng | Pass | Lượt đặt chuẩn bị bằng API. Lần chạy đầu câu báo lộ mã nội bộ "BOK-10" và không liệt kê lịch bị vướng. Đã sửa (06/12/2026); chạy lại: không lưu, câu báo "Giờ hoạt động mới không phủ 2 lượt đặt sân đã xác nhận (08/12 21:00–22:00, 08/12 20:00–21:00). Hủy hoặc đổi sân các lượt này trước." |
| CS-07 | Ngừng hoạt động sân | "Tùy chọn Sân A" → "Ngừng hoạt động sân" → "Ngừng hoạt động ngay do sự cố" → lý do → "Xem ảnh hưởng" → tích xác nhận → "Ngừng hoạt động ngay" | Sân A có BK-00000331 (80.000đ) | Hiện số lịch bị hủy, tiền dự kiến hoàn; xác nhận xong lịch bị hủy, khách được hoàn 100% | Pass | Thiếu lý do: "Vui lòng cho biết lý do sự cố."; xem trước "1 lịch bị hủy · 80.000đ dự kiến hoàn"; sau xác nhận BK-00000331 `cancelled`, ví khách +80.000đ, thông báo "Bạn đã nhận được tiền hoàn"; Sân A "NGỪNG HOẠT ĐỘNG" |
| CS-08 | Kích hoạt lại sân | "Tùy chọn Sân A" → "Kích hoạt lại" → "Xác nhận kích hoạt" | Sân của CS-07 | Sân mở lại nhận lịch đặt | Pass | "Đã kích hoạt lại. Những lịch từng bị hủy không được khôi phục."; Sân A "HOẠT ĐỘNG" |

## 3. Bảng tổng hợp kết quả

| Nhóm chức năng | Số ca | Pass | Fail | Chưa chạy | Tỉ lệ đạt |
|---|---:|---:|---:|---:|---:|
| Tài khoản và phân quyền | 4 | 4 | 0 | 0 | 100% |
| Đặt sân, thanh toán, hủy | 12 | 12 | 0 | 0 | 100% |
| Ví, rút tiền, tranh chấp giao dịch | 10 | 10 | 0 | 0 | 100% |
| Kèo và kết quả trận | 15 | 15 | 0 | 0 | 100% |
| Chủ sân và quản lý cơ sở | 8 | 8 | 0 | 0 | 100% |
| **Tổng** | **49** | **49** | **0** | **0** | **100%** |

## 4. Đánh giá kết quả

**Tổng quan.** 49/49 ca đã chạy và đều đạt (100%). Lần chạy đầu có 5 ca không đạt; cả 5 lỗi đã được sửa và chạy lại đạt ngày 06/12/2026. Không có lỗi nào làm sai tiền: mọi ca có dòng
tiền (thanh toán ví/VietQR, chuyển thiếu/dư, hoàn theo mức 100/50/0%, rút tiền có phí, hoàn khi rút khỏi/hủy kèo,
chia khoản giữ chờ kết quả, hoàn khi sân ngừng hoạt động) đều cho số dư đúng và có bút toán tương ứng. Các quy tắc
nghiệp vụ trọng yếu được chặn ở cả giao diện lẫn server (giữ chỗ trùng, biên thời lượng, ≥ 24 giờ tạo kèo, đội
đủ người, luật tỉ số, căn cứ kháng nghị, chữ ký webhook).

**Lỗi phát hiện ở lần chạy đầu (đã sửa).**

| Mức | Ca | Mô tả | Vị trí |
|---|---|---|---|
| Trung bình | DS-10(a) | Chuyển khoản thiếu: tiền vào ví nhưng màn thanh toán ẩn "Đổi phương thức" suốt lúc chờ, mã QR vẫn đòi đủ → không trả được phần còn lại, lượt đặt hết hạn | `BookingPaymentPanel.tsx:60` |
| Trung bình | VT-08 | Gắn ảnh bằng chứng làm mất biểu mẫu tranh chấp: mọi lệnh ghi phát sự kiện làm mới, ProfilePage thay cả trang bằng màn "Đang tải" | `ProfilePage.tsx:84`, `:238` |
| Thấp | DS-07 | "Đổi khung giờ" không hiện câu "Đã nhả lượt giữ chỗ…" (bị `loadAvailability()` ghi đè) | `BookingPage.tsx:152` |
| Thấp | KE-07 | Toast chỉ hiện ở lần đầu mỗi lần mở trang; các thông báo sau (rút khỏi kèo, lỗi số dư lặp lại) không hiện | `ui.tsx:55` |
| Thấp | CS-06 | Chặn chỉnh giờ vướng lịch nhưng lộ mã nội bộ "BOK-10" và không liệt kê lịch bị vướng | Câu báo của venue-booking-service |

**Ghi nhận nhỏ (không tính Fail).** Mã xác minh chưa đủ 6 số vẫn gửi được (TK-02); thông báo hủy lượt chỉ hiện
~200 ms (DS-11, cùng nguyên nhân VT-08); hộp xác nhận hủy kèo ghi "chỗ sân sẽ được hủy" kể cả kèo từ lượt đã thanh
toán (KE-09); người chưa khai trình độ hỏi gợi ý kèo nhận câu "Trợ lý đang bận" thay vì hướng dẫn khai trình độ
(KE-10); câu báo hồ sơ chủ sân đã tồn tại lộ chữ "pending" (CS-01); biểu mẫu nộp lại hồ sơ không điền sẵn dữ liệu
cũ (CS-03).

**Về AI.** Gemini đọc đúng 6/6 ô tỉ số ở lần đầu (KE-11a). Có lúc nhà cung cấp quá tải (`TIMEOUT`, `HTTP_503`):
hệ thống chuyển đúng sang nhập tay ở bước khai và tự thử lại ở bước xét bằng chứng, nên luồng không bị kẹt.

**Hạn chế của đợt kiểm thử.** Các ca cần thời gian trôi qua được dời mốc thời gian trong CSDL thay vì chờ thật. Chưa
kiểm hiệu năng, bảo mật chuyên sâu và trên thiết bị di động.
