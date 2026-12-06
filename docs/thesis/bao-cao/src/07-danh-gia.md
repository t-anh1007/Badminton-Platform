# ĐÁNH GIÁ VÀ THẢO LUẬN

Chương này đánh giá hệ thống đã xây dựng ở bốn khía cạnh: kết quả kiểm thử tự động, kết quả kiểm thử hệ thống theo màn hình, kết quả đo đạc kiến trúc microservices, và mức độ hoàn thành so với mục tiêu đặt ra ở Chương 1. Cuối chương tổng hợp những ưu điểm và hạn chế mà nhóm nhận thấy sau quá trình thực hiện. Kết quả đo độ chính xác của AI đã được trình bày ở mục 5.1.6 nên không lặp lại ở đây.

## Kiểm thử tự động

### Phương pháp kiểm thử tự động

Nhóm viết kiểm thử tự động song song với việc phát triển chức năng, và đặt tệp kiểm thử ngay cạnh mã nguồn hoặc trong thư mục `test` của từng service. Có ba mức kiểm thử tự động:

- **Kiểm thử giao diện:** dùng Vitest và Testing Library để kiểm tra component, trang và luồng thao tác; các lời gọi API được giả lập.
- **Kiểm thử service:** dùng Vitest và Supertest gọi thẳng vào route HTTP của từng service. Các bài kiểm thử này chạy với PostgreSQL, RabbitMQ và Redis thật trong Docker chứ không giả lập cơ sở dữ liệu, nhờ đó kiểm tra được cả giao dịch, ràng buộc loại trừ, khóa và việc phát, nhận sự kiện qua outbox. Nhóm đặc biệt chú ý tới các ca liên quan đến tiền (ghi sổ cái, hoàn tiền, rút tiền, đối soát) và các ca đồng thời như hai người cùng giữ một khung giờ hay hai lần thanh toán cùng lúc.
- **Kiểm thử đầu cuối (E2E):** dùng Playwright điều khiển trình duyệt đi qua các luồng chính trên toàn bộ hệ thống. Bộ kịch bản gồm 5 tệp, cần chạy đủ sáu service và Web App.

### Kết quả kiểm thử tự động

Toàn bộ kiểm thử giao diện và kiểm thử service được chạy ngày 06/11/2026 trên máy Windows, Node.js 22.18, với hạ tầng chạy trong Docker. Kết quả được tổng hợp ở Bảng 7.1.

Table: Kết quả kiểm thử tự động ngày 06/11/2026
Widths: 28,14,14,14,14,16
| Phần | Số tệp | Đạt | Bỏ qua | Lỗi | Thời gian |
|---|---|---|---|---|---|
| Web App | 60 | 258 | 0 | 0 | 66,4 s |
| account-service | 16 | 61 | 2 | 0 | 10,2 s |
| venue-booking-service | 22 | 169 | 0 | 0 | 12,0 s |
| finance-service | 19 | 138 | 4 | 0 | 44,1 s |
| matchmaking-service | 42 | 339 | 5 | 0 | 106,2 s |
| community-service | 5 | 28 | 1 | 0 | 8,5 s |
| **Tổng** | **164** | **993** | **12** | **0** | |

Ngoài 164 tệp trên còn 4 tệp chỉ chạy khi bật biến môi trường kiểm tra cấu trúc cơ sở dữ liệu của giai đoạn trước. Mười hai ca bỏ qua là các ca có điều kiện tương tự, hoặc kịch bản đã được kiểm ở service khác (ví dụ việc khóa tài khoản chủ sân được kiểm ở venue-booking-service). API Gateway không có kiểm thử riêng vì chỉ chuyển tiếp yêu cầu.

Cần nói thêm rằng lần chạy đầu tiên trong ngày có nhiều ca lỗi ở venue-booking, finance và matchmaking, còn community-service không khởi động được. Sau khi kiểm tra, nguyên nhân đều nằm ở môi trường cục bộ: Prisma Client cũ hơn schema, thiếu migration, tài khoản cơ sở dữ liệu của community thiếu quyền tạo schema kiểm thử, và còn sót dữ liệu mùa giải từ lần chạy lỗi. Sau khi xử lý các điểm này, toàn bộ ca kiểm thử đều đạt mà không phải sửa mã nguồn. Bộ kịch bản E2E chưa được chạy lại ở phiên bản cuối; thay vào đó, nhóm thực hiện một đợt kiểm thử hệ thống theo màn hình đi qua toàn bộ hệ thống, trình bày ở mục 7.2.

## Kiểm thử hệ thống theo màn hình

### Kế hoạch kiểm thử

Kiểm thử tự động chứng minh được từng service xử lý đúng, nhưng chưa cho thấy hệ thống có chạy đúng khi người dùng thao tác thật trên màn hình hay không. Vì vậy ngày 19/11/2026 nhóm thực hiện một đợt kiểm thử hệ thống theo kế hoạch tóm tắt ở Bảng 7.2.

Table: Kế hoạch kiểm thử hệ thống
Widths: 22,78
| Hạng mục | Nội dung |
|---|---|
| Mục tiêu | Kiểm chứng các chức năng cốt lõi chạy đúng đặc tả khi người dùng thao tác thật trên giao diện, đi qua đủ các thành phần: Web App, API Gateway, các service, cơ sở dữ liệu và RabbitMQ |
| Phạm vi | 11 use case mức A (UC09–UC16b, UC23, UC24) và nhóm đăng ký, đăng nhập, phân quyền. Không gồm cộng đồng, bảng xếp hạng và trợ lý chat, trừ chức năng gợi ý kèo của UC15 |
| Phương pháp | Kiểm thử hộp đen theo màn hình. Mỗi chức năng chọn luồng chính và các ngoại lệ quan trọng; các giá trị biên của cùng một quy tắc được gom vào một ca, cột dữ liệu kiểm thử liệt kê từng giá trị và kết quả mong đợi tương ứng |
| Môi trường | Windows 10 Pro, Node.js 22.18, Docker Desktop; PostgreSQL, Redis, RabbitMQ và MinIO (thay cho Cloudflare R2); sáu service backend và Web App chạy cục bộ; trình duyệt Chromium |
| AI | Gemini API thật, mô hình gemini-3.5-flash-lite cho gợi ý kèo và đọc ảnh bảng tỉ số |
| Dữ liệu | Bộ tài khoản mẫu gồm một Admin, hai chủ sân đã được duyệt, bốn người chơi và một tài khoản đăng ký mới trong đợt kiểm thử; ba cơ sở mẫu mở cửa 05:00–22:00, mỗi lượt đặt 60–180 phút |
| Giả lập bên ngoài | Không chuyển khoản thật: thông báo tiền vào, tiền ra của SePay được giả lập bằng webhook có chữ ký HMAC-SHA256 đúng chuẩn SePay. Các ca cần thời gian trôi qua (trận đã kết thúc, ca chơi đã xong) được chuẩn bị bằng cách dời mốc thời gian của dữ liệu trong cơ sở dữ liệu |
| Chuẩn bị dữ liệu | Dữ liệu tiền đề không phải đối tượng của ca (lượt đặt sân có sẵn, yêu cầu rút của người khác, người tham gia kèo) được tạo bằng API; mọi thao tác thuộc nội dung ca đều làm trên giao diện. Một số ca gửi thẳng yêu cầu vi phạm tới máy chủ để khẳng định giao diện không phải lớp chặn duy nhất |
| Tiêu chí đạt | Ca đạt (Pass) khi kết quả thực tế khớp toàn bộ cột kết quả mong đợi; lệch bất kỳ điểm nào là không đạt (Fail), lý do ghi ở cột ghi chú |

Các ca kiểm thử được chia thành năm nhóm theo phân hệ. Mỗi ca gồm các cột: mã ca (TestCaseID), tên ca (TestCase title), các bước thực hiện (Test execution), dữ liệu kiểm thử (Test inputs), kết quả mong đợi (Expected Result), kết quả (Result) và ghi chú (Notes). Các ca liên quan tới tiền được kiểm tra thêm số dư ví và bút toán trong cơ sở dữ liệu sau khi thao tác.

### Kịch bản và kết quả kiểm thử

Nhóm đầu tiên kiểm tra đăng ký, đăng nhập và việc chặn truy cập theo vai trò, vì đây là điều kiện để mọi ca sau có ý nghĩa.

Table: Kịch bản kiểm thử nhóm 1 – Tài khoản và phân quyền
Widths: 10,12,17,16,17,9,19
| TestCaseID | TestCase title | Test execution | Test inputs | Expected Result | Result | Notes |
|---|---|---|---|---|---|---|
| TK-01 | Đăng ký tài khoản và xác minh email | Mở "Đăng ký" → nhập thông tin → Đăng ký → nhập mã 6 số nhận qua email | Email mới `tester1@…`, mật khẩu hợp lệ, mã xác minh đúng | Tạo tài khoản, xác minh thành công, đăng nhập được | Pass | Hiện "Xác minh thành công.", đăng nhập vào trang chủ. Mã lấy từ log email chế độ dev |
| TK-02 | Đăng ký với dữ liệu không hợp lệ | Nhập từng bộ dữ liệu sai → Đăng ký | (a) email đã tồn tại; (b) mật khẩu quá ngắn; (c) mã xác minh sai | Từ chối, báo lỗi tương ứng từng trường hợp | Pass | (a) "Email đã được sử dụng."; (b) "Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số."; (c) "Mã xác minh không đúng hoặc đã hết hạn." Ghi nhận: mã chưa đủ 6 số vẫn gửi được, nhận câu chung "Dữ liệu gửi lên không hợp lệ." |
| TK-03 | Đăng nhập | Mở "Đăng nhập" → nhập email, mật khẩu | (a) đúng; (b) sai mật khẩu | (a) Vào hệ thống đúng vai trò; (b) báo sai thông tin, không vào được | Pass | (b) "Email hoặc mật khẩu không đúng." |
| TK-04 | Phân quyền theo vai trò | Người chơi mở `/admin`, `/manage`, gọi API quản trị; admin đăng nhập | tester1; admin | Người chơi bị chặn khu vực quản trị / chủ sân; admin vào được khu quản trị | Pass | Giao diện: "Bạn chưa có quyền truy cập"; API `GET /providers?status=pending` trả 403 FORBIDDEN; admin vào thẳng `/admin` |

Nhóm thứ hai đi qua luồng đặt sân, thanh toán và hủy lượt đặt sân, gồm cả các giá trị biên về thời lượng, số tiền chuyển khoản và các mốc hoàn tiền 24 giờ, 6 giờ.

Table: Kịch bản kiểm thử nhóm 2 – Đặt sân, thanh toán, hủy lượt đặt sân (UC09, UC10, UC11)
Widths: 10,12,17,16,17,9,19
| TestCaseID | TestCase title | Test execution | Test inputs | Expected Result | Result | Notes |
|---|---|---|---|---|---|---|
| DS-01 | Xem lịch trống và giá sân | Mở cơ sở → "Đặt sân" → chọn sân con, ngày | Nhà Thi Đấu Thủ Đức, Sân 1, 20/11/2026 | Hiển thị các khung giờ kèm giá, khung đã đặt/đang giữ bị khóa | Pass | 17 khung 05:00–22:00; 90.000đ, giờ cao điểm từ 17:00 là 140.000đ |
| DS-02 | Biên thời lượng một lượt đặt | Chọn số khung giờ liền nhau tăng dần | 1 / 3 / 4 khung (60 / 180 / 240 phút; quy tắc 60–180) | 1 và 3 khung: hiện tổng tiền; 4 khung: báo "Mỗi lượt đặt tối đa 180 phút…", giữ lựa chọn cũ | Pass | 1 khung 90.000đ; 3 khung 270.000đ; khung thứ 4 bị chặn đúng câu báo, giữ 08:00–11:00 |
| DS-03 | Chọn khung giờ không hợp lệ | Chọn khung đã qua; chọn hai khung không liền nhau | Ngày 19/11 lúc 10:01; 08:00–11:00 rồi 13:00 | Không cho chọn khung đã qua; báo chỉ chọn được khung liền nhau | Pass | Khung 05:00–11:00 hôm nay không hiện; "Chỉ có thể chọn các khung giờ trống liền nhau trên cùng một sân." |
| DS-04 | Xác nhận đặt sân, giữ chỗ 10 phút | Chọn khung hợp lệ → "XÁC NHẬN" | player1, Sân 1, 20/11 08:00 | Tạo lượt "Đang giữ chỗ", hiện đồng hồ 10 phút và khối thanh toán | Pass | Đồng hồ "Giữ chỗ 09:52", khối "Thanh toán đặt sân" |
| DS-05 | Cảnh báo trùng lịch cá nhân | Đặt khung trùng giờ với lượt đã có của mình | Sân 2, 20/11 08:00 (đã có BK-00000319 ở Sân 1) | Hiện "Cảnh báo trùng lịch"; "Vẫn tiếp tục" đi tiếp, "Quay lại" về chọn giờ | Pass | Hộp cảnh báo liệt kê lượt trùng; "Quay lại" không tạo giữ chỗ; "Vẫn tiếp tục" tạo giữ chỗ |
| DS-06 | Hai người cùng giữ một khung giờ | player1 đang giữ khung X; player2 chọn khung X và xác nhận | Sân 2, 20/11 08:00 | player2 thấy khung bị khóa hoặc báo "Khung giờ vừa có người khác giữ chỗ." | Pass | player2 gọi API: chọn khung 409 `SLOT_CONFLICT`; giữ chỗ 409 `SLOT_ON_HOLD` "Khung giờ vừa có người khác giữ chỗ." |
| DS-07 | Đổi khung giờ khi đang giữ chỗ | Ở khối thanh toán bấm "Đổi khung giờ" | Lượt đang giữ của DS-04 | Báo "Đã nhả lượt giữ chỗ…", khung giờ mở lại | **Fail** | Khung giờ mở lại đúng, nhưng **không hiện câu báo**: `loadAvailability()` ghi đè thông báo thành rỗng ngay sau khi đặt. Mức thấp |
| DS-08 | Thanh toán bằng số dư ví | Chọn "Số dư ví" → "Thanh toán số dư" | (a) player1 ví 1.000.000đ; (b) tester1 ví 0đ | (a) Trừ ví, lượt đặt "Đã xác nhận", sang trang xác nhận; (b) báo "Số dư không đủ." | Pass | (a) BK-00000319 xác nhận, ví còn 910.000đ; (b) "Số dư không đủ.", vẫn ở màn thanh toán |
| DS-09 | Thanh toán chuyển khoản VietQR | "Chuyển khoản VietQR" → "Tạo mã SePay" → giả lập tiền vào | 90.000đ, nội dung có `KLTCD6A14F4` | Hiện QR + nội dung; tiền về thì lượt đặt "Đã xác nhận" | Pass | Giả lập webhook SePay. Trang tự chuyển sang xác nhận BK-00000320 |
| DS-10 | Biên số tiền chuyển khoản | Giả lập tiền vào với số tiền khác nhau | (a) 50.000đ / 90.000đ; (b) 100.000đ / 90.000đ; (c) 25.000đ không có mã; (d) chữ ký sai | (a) cộng ví, khoản vẫn chờ, người chơi trả được phần còn lại; (b) xác nhận, phần dư vào ví; (c) vào hàng chờ đối soát; (d) 401, không ghi nhận | **Fail** | Giả lập webhook SePay. (b) BK-00000322 xác nhận, ví +10.000đ; (c) xem VT-07; (d) 401 `INVALID_WEBHOOK_SIGNATURE`. **(a) lỗi**: 50.000đ vào ví đúng, nhưng màn thanh toán ẩn "Đổi phương thức" suốt lúc chờ tiền, mã QR vẫn đòi đủ 90.000đ; chuyển thêm 40.000đ cũng chỉ vào ví → không trả được phần còn lại, lượt hết hạn (tiền không mất, nằm trong ví). Mức trung bình |
| DS-11 | Hủy lượt đặt sân theo mức hoàn | "Xem mức hoàn" → "Xác nhận hủy" | (a) BK-00000322 còn ~45 giờ; (b) BK-00000320 còn ~21 giờ; (c) BK-00000323 còn ~4 giờ | Mức hoàn (a) 100%; (b) 50%; (c) 0%; tiền hoàn vào ví, khung giờ mở lại, báo hủy thành công | Pass | Hiện đúng "Bạn sẽ được hoàn 100% / 50% / 0%"; ví +90.000đ / +45.000đ / +0đ; khung mở lại. Ghi nhận: câu "Đã hủy lượt đặt sân và yêu cầu hoàn …%" chỉ hiện ~200 ms rồi mất |
| DS-12 | Đổi ý không hủy | "Xem mức hoàn" → "Giữ lượt đặt sân" | BK-00000319 | Đóng hộp xác nhận, lượt giữ nguyên | Pass | |

Nhóm thứ ba kiểm tra ví, rút tiền, đối soát giao dịch SePay và tranh chấp giao dịch, tập trung vào các biên số tiền và các thao tác của Admin lên tiền.

Table: Kịch bản kiểm thử nhóm 3 – Ví, rút tiền, đối soát, tranh chấp giao dịch (UC12, UC13)
Widths: 10,12,17,16,17,9,19
| TestCaseID | TestCase title | Test execution | Test inputs | Expected Result | Result | Notes |
|---|---|---|---|---|---|---|
| VT-01 | Biên số tiền rút | Mở ví → "Rút tiền" → nhập số tiền, tài khoản nhận → gửi | 9.999đ / 10.000đ / 2.000.000đ (số dư 1.055.000đ) | 9.999đ và vượt số dư bị từ chối kèm thông báo; 10.000đ tạo yêu cầu "Đang chờ xử lý" | Pass | 9.999đ: "Nhập đủ thông tin và số tiền từ 10.000đ."; 2.000.000đ: "Số tiền rút vượt quá số dư."; 10.000đ: yêu cầu WD2CB1DE1CC3DB `pending`, tạm giữ 10.000đ |
| VT-02 | Chỉ một yêu cầu rút đang xử lý | Gửi yêu cầu thứ hai khi yêu cầu đầu chưa xử lý | Ví đã có yêu cầu chờ | Báo "Đã có yêu cầu rút đang xử lý." | Pass | Giao diện mở hộp "Yêu cầu rút tiền đang xử lý" thay cho biểu mẫu; API trả 409 `WITHDRAWAL_PENDING` đúng câu báo |
| VT-03 | Phí rút vượt hạn mức ngày | Rút số tiền vượt 1.000.000đ trong ngày | 1.050.000đ (người chơi, chưa rút hôm nay) | Phí 1% phần vượt (500đ), trừ vào số nhận về | Pass | Màn hình hiện "Phí vượt hạn mức: 500đ · Bạn nhận về: 1.049.500đ"; yêu cầu WD0214063BAF48 lưu `amount` 1.049.500đ, `fee` 500đ |
| VT-04 | Hủy yêu cầu rút | "Hủy yêu cầu" | Yêu cầu WD2CB1DE1CC3DB | Tiền tạm giữ (và phí) trả về số dư | Pass | "Đã hủy yêu cầu rút tiền."; số dư về 1.055.000đ, tạm giữ 0đ, hạn mức miễn phí trả lại 1.000.000đ |
| VT-05 | Admin chi tiền, SePay xác nhận | Admin mở hàng chờ rút → "QR" → giả lập tiền ra với mã WD | WD0214063BAF48, 1.049.500đ | Yêu cầu chuyển "Đã chi" | Pass | Giả lập webhook SePay. Hộp QR tự đóng, trạng thái "ĐÃ CHI" |
| VT-06 | Admin từ chối / ghi nhận chi ngoài SePay | "Từ chối" (thiếu lý do, có lý do); "Đã chuyển" + mã tham chiếu | Yêu cầu 20.000đ của player2 và player3 | Thiếu lý do bị chặn; từ chối trả tiền về ví; "Đã chuyển" chuyển "Đã chi", có lưu vết | Pass | Thiếu lý do: "Nhập lý do trước khi xác nhận thao tác này."; mỗi thao tác có bước xác nhận "không thể đảo ngược", lý do lưu audit; ví player2 trả đủ 1.050.000đ. Yêu cầu dữ liệu tạo bằng API |
| VT-07 | Đối soát tiền vào không khớp | Admin tab "Đối soát" → "Gán ví cá nhân" → chọn người, nhập lý do → xác nhận | GD-00000051 25.000đ (từ DS-10(c)) → tester1 | Cộng đúng số tiền vào ví người được gán, lưu vết | Pass | Ví tester1 0đ → 25.000đ; hàng chờ còn 5/5 giao dịch |
| VT-08 | Gửi tranh chấp giao dịch | "Tranh chấp" → "Báo vấn đề" → chọn vấn đề, nhập mô tả, SĐT, thêm ảnh → "Gửi yêu cầu" | BK-00000325 (VietQR, kết thúc 08:00 hôm nay), 1 ảnh PNG | Tạo tranh chấp "Đang xem xét", tạm giữ doanh thu | **Fail** | Dời giờ chơi về quá khứ. Không kèm ảnh: tạo KN-00000046 `open` đúng. **Gắn ảnh thì biểu mẫu bị xóa**: xin URL tải ảnh là lệnh ghi → phát `courtin:data-invalidated` → ProfilePage đặt `pageLoading` và thay cả trang bằng màn "Đang tải", biểu mẫu mất trạng thái. Backend tải ảnh vẫn đúng (201, PUT MinIO 200). Mức trung bình |
| VT-09 | Điều kiện gửi tranh chấp | Mở mục hỗ trợ / gửi lại | (a) player1 không có ca VietQR vừa kết thúc; (b) gửi lại cho BK-00000325 | (a) "Hiện không có lượt đặt sân cần hỗ trợ"; (b) "Lượt đặt sân đã có tranh chấp." | Pass | (b) API 409 `DISPUTE_EXISTS`; giao diện ẩn lượt đã có tranh chấp |
| VT-10 | Admin quyết định tranh chấp | Admin chọn "Hoàn một phần" → nhập số tiền, lý do → "Xem lại & xác nhận" → "Xác nhận quyết định" | (a) 100.000đ > 90.000đ; (b) 30.000đ | (a) báo số tiền không hợp lệ; (b) cộng tiền hoàn vào ví, phần còn lại cho chủ sân, đóng tranh chấp | Pass | (a) "Nhập số tiền hoàn hợp lệ, không vượt giá trị lượt đặt sân."; (b) ví player4 `refund +30.000đ`; doanh thu còn lại 54.000đ chủ sân + 6.000đ phí nền tảng (tổng 90.000đ), đã chuyển; tranh chấp `resolved` |

Nhóm thứ tư là nhóm lớn nhất, đi trọn vòng đời một kèo đấu: tạo kèo, tham gia, rút, mời đồng đội, hủy kèo, gợi ý bằng AI, khai kết quả bằng ảnh có AI đọc tỉ số, phản đối, nộp bằng chứng, kháng nghị và Admin phúc thẩm.

Table: Kịch bản kiểm thử nhóm 4 – Kèo và kết quả trận (UC14, UC15, UC16a, UC16b)
Widths: 10,12,17,16,17,9,19
| TestCaseID | TestCase title | Test execution | Test inputs | Expected Result | Result | Notes |
|---|---|---|---|---|---|---|
| KE-01 | Tạo kèo giao lưu từ khung giờ mới / đang giữ | "Tạo kèo" → "Tạo khung giờ mới" → chọn sân, giờ → cấu hình → "Công bố kèo" → "Đóng phần góp" bằng số dư | Bình Thạnh Sân 1, 21/11 18:00–20:00 (220.000đ), đánh đôi, BO3, 5:5 | Hiện dòng tiền dự kiến; tạo kèo, trả phần góp xong kèo "Đang mở" | Pass | Dòng tiền: phần góp 55.000đ (220.000đ / 4). KEO-00000757 "Chờ chủ kèo đóng phần" → trả xong báo "Đã thanh toán phần của chủ kèo bằng số dư.", kèo `open`. Ghi nhận: lần đầu ví thiếu tiền (402) thì Toast báo lỗi chỉ hiện ở lần đầu, các lần sau không báo lại |
| KE-02 | Biên điều kiện tạo kèo | Tạo kèo với từng nguồn | (a) khung 20/11 08:00 (< 24 giờ); (b) BO5 cho khung 60 phút | (a) "Chỉ tạo được kèo cho khung giờ còn ít nhất 24 giờ nữa."; (b) "… chỉ áp dụng thể thức BO3." | Pass | (a) Giao diện khóa khung < 24 giờ kèm câu báo; API trả 422 `MATCH_LEAD_TOO_SHORT`. (b) Giao diện khóa lựa chọn BO5; chưa kiểm được phía server |
| KE-03 | Kèo xếp hạng chưa đủ điều kiện | Chọn chế độ "Xếp hạng" → "Công bố kèo" | tester1 chưa khai trình độ đánh đơn | Báo lý do tương ứng, không tạo kèo | Pass | Màn hình cảnh báo trước "Bạn chưa khai trình độ đánh đơn."; bấm công bố: "Chưa công bố được kèo – Hãy khai trình độ đánh đơn trước khi tạo kèo xếp hạng đánh đơn." |
| KE-04 | Tạo kèo từ lượt đặt sân đã thanh toán | "Lượt đặt sân đã thanh toán" → chọn lượt → đánh đôi → "Công bố kèo" | player3, BK-00000328 (22/11 18:00–20:00, đã trả 220.000đ) | Kèo "Đang mở" ngay, không cần trả phần góp | Pass | Dòng tiền "Cần trả thêm 0đ", "không ghi nhận tiền sân lần hai", dự kiến hoàn 165.000đ khi chốt; KEO-00000758 `open`. Lượt đặt chuẩn bị bằng API |
| KE-05 | Tìm kèo và tham gia | Trang Tìm kèo → lọc → mở kèo → "Vào đội B" → trả phí bằng số dư | player2 vào KEO-00000757 | Giữ chỗ 10 phút; trả phí xong chỗ được xác nhận | Pass | Lọc "Ngày mai" ra 0 kèo, "Cuối tuần" ra 2 kèo; giữ chỗ "09:56"; ví −55.000đ, chỗ "Đã đóng – có thể rút trước hạn chốt" |
| KE-06 | Đội đã đủ người | Chọn đội đã đủ chỗ | Đội A của KEO-00000758 (chủ kèo + đồng đội) | Báo "Đội này đã đủ người. Hãy chọn đội còn chỗ." | Pass | Giao diện chỉ cho "Vào đội B"; API vào đội A trả 409 `MATCH_TEAM_FULL` đúng câu báo |
| KE-07 | Rút khỏi kèo trước hạn chốt | "Rút khỏi kèo" → "Xác nhận" | player2 của KE-05 | Chỗ mở lại, hoàn 100% phí vào ví, báo "Đã rút khỏi kèo." | **Fail** | Ví hoàn đủ 55.000đ, chỗ Đội B mở lại. **Không hiện "Đã rút khỏi kèo."**: Toast đã dùng cho thông báo trả phí trước đó nên không hiện lại. Mức thấp |
| KE-08 | Mời đồng đội | Chủ kèo đôi nhập email → "Gửi lời mời"; người được mời "Từ chối" / "Nhận lời" | player3 mời player2 (từ chối), rồi mời player4 (nhận) | Nhận: vào đội chủ kèo; từ chối: lời mời bị từ chối | Pass | "Đã gửi lời mời tới đồng đội."; player2: "Đã từ chối lời mời."; player4: "Đã nhận lời đánh cặp.", vào Đội A, trả 55.000đ. Lời mời thứ hai gửi bằng API |
| KE-09 | Hủy kèo trước hạn chốt | Chủ kèo "Hủy kèo" → "Xác nhận" | KEO-00000758 (nguồn lượt đã trả, player4 đã đóng 55.000đ) | Kèo "Đã hủy", hoàn 100% cho người tham gia, giữ nguyên lượt đặt sân | Pass | Kèo `cancelled`; BK-00000328 vẫn `confirmed`; ví player4 +55.000đ. Ghi nhận: hộp xác nhận ghi "chỗ sân sẽ được hủy… theo chính sách hoàn tiền của sân", sai với kèo từ lượt đã thanh toán |
| KE-10 | Gợi ý kèo bằng AI | Bong bóng chat → "Tìm kèo phù hợp" | player1 (đã khai trình độ đơn); KEO-00000759 đánh đơn đang mở | Danh sách kèo hợp trình độ kèm lời giải thích | Pass | Gọi Gemini thật. "Tìm thấy 1 kèo phù hợp… Điểm 85…" kèm giải thích của AI. Môi trường: `.env` local thiếu `GEMINI_MODEL`, đã bổ sung trong cấu hình chạy thử. Ghi nhận: người chưa khai trình độ (player2) nhận câu "Trợ lý đang bận… Nguồn AI tạm thời chưa sẵn sàng" thay vì hướng dẫn khai trình độ (API trả `PASSPORT_REQUIRED`) |
| KE-11 | Khai kết quả bằng ảnh, AI đọc tỉ số | Mở kèo đã đấu → "Kết quả trận" → chọn ảnh bảng tỉ số | (a) KEO-00000759, ảnh bảng 3 set 15–21, 21–19, 17–21; (b) KEO-00000760, ảnh 2 set khi Gemini quá tải | (a) AI đọc tỉ số từng set, hiện bản nháp kèm mức tin cậy; (b) AI không đọc được thì mở bảng nhập tay, tối đa mức Vàng | Pass | Gọi Gemini thật; dời giờ trận về sáng 19/11. (a) AI điền đúng cả 6 ô, "Đội B thắng 2–1", "Dự kiến: Vàng – Ảnh không có giờ chụp". (b) Gemini `TIMEOUT`/`HTTP_503`: "Chưa đọc được ảnh. Nhập tỉ số theo ảnh…", bản khai `manualEntry`, mức `yellow`, cờ `AI_UNAVAILABLE`. Môi trường: `.env` local thiếu `AI_OCR_CHAIN`, đã bổ sung trong cấu hình chạy thử |
| KE-12 | Biên luật tỉ số | Sửa Set 2 trên bản nháp → "Gửi kết quả" | 21–19, 22–20, 30–29 (hợp lệ); 21–20, 31–29 (sai) | Hợp lệ được gửi; sai báo "Tỉ số chưa hợp lệ theo luật…" | Pass | 21–20, 31–29: khóa nút gửi, báo "Tỉ số chưa hợp lệ theo luật: set thắng cần 21 điểm, từ 20–20 phải hơn 2 điểm (tối đa 30)."; ba bộ hợp lệ cho gửi. Bản khai lưu `TEAM_B_WIN`, `yellow`, `NO_CAPTURE_TIME` |
| KE-13 | Đội kia đồng ý, hệ thống chốt | Thành viên đội kia xem bản khai → "Đồng ý kết quả" | player3 (Đội A, thua) với bản khai KE-12 | Chốt kết quả, chia khoản giữ chờ cho đội thắng, cập nhật điểm | Pass | Màn phản hồi hiện bản khai, ảnh, số AI đọc, lý do mức Vàng, hạn 6 giờ (tự chốt 18:19). Sau khi đồng ý: hồ sơ `final`, `TEAM_B_WIN`; finance nhận `MatchResultFinalized`. Tỷ lệ 5:5 nên khoản giữ 0đ; rating không đổi đúng quy tắc vì đối thủ chưa có hồ sơ trình độ (`rated=false`) |
| KE-14 | Phản đối và nộp bằng chứng | Đội thua "Phản đối" → "Tỉ số sai" → hai đội nộp ảnh → "Đội tôi đã nộp đủ" | KEO-00000760 (7:3, giữ 28.000đ); chỉ Đội A nộp ảnh | Mở 2 giờ nộp ảnh; công bố kết quả tạm kèm lý do, mở 6 giờ kháng nghị | Pass | `evidence_window` hạn 2 giờ, ảnh giữ kín; sau khi AI đọc lại được (thử lại sau lỗi 503): "Kết quả tạm theo luật bằng chứng – Đội A thắng", lý do "Chỉ có bằng chứng hợp lệ ủng hộ…" kèm "Luật 31", kháng nghị đến 18:25 (6 giờ) |
| KE-15 | Kháng nghị và Admin phúc thẩm | Đội thua "Kháng nghị" (không căn cứ, có căn cứ) → Admin chọn kết quả cuối, lý do, "Không có căn cứ" → xem trước → xác nhận | Kết quả tạm của KE-14 | Không căn cứ bị chặn; có căn cứ chuyển Admin; Admin chốt, chia tiền theo kết quả cuối | Pass | Không căn cứ: nút gửi bị khóa, API 400 `RESULT_APPEAL_GROUNDS_REQUIRED`. Có căn cứ: `admin_review`. Admin xem trước "Phạm Quốc Bảo nhận lại 28.000đ", chốt `TEAM_A_WIN`; ví người thắng +28.000đ. Hồ sơ cũ quá 48 giờ có nhãn "QUÁ HẠN 48 GIỜ" |

Nhóm cuối cùng kiểm tra quy trình trở thành chủ sân và quản lý cơ sở, sân con, gồm việc chặn chỉnh giờ khi vướng lịch đã xác nhận và ngừng hoạt động sân.

Table: Kịch bản kiểm thử nhóm 5 – Chủ sân và quản lý cơ sở (UC23, UC24)
Widths: 10,12,17,16,17,9,19
| TestCaseID | TestCase title | Test execution | Test inputs | Expected Result | Result | Notes |
|---|---|---|---|---|---|---|
| CS-01 | Nộp hồ sơ chủ sân | "Hợp tác chủ sân" → nhập → "Gửi hồ sơ" | tester1: (a) bỏ trống; (b) "Sân Kiểm Thử Q7" + liên hệ; (c) gửi lần hai | (a) báo cần nhập; (b) "Hồ sơ đã được gửi để xét duyệt."; (c) không tạo hồ sơ thứ hai | Pass | (a) "Vui lòng nhập tên tổ chức và thông tin liên hệ."; (b) mã NCC-00000378, "Hồ sơ đang chờ duyệt"; (c) API 409 `PROVIDER_PROFILE_EXISTS`. Ghi nhận: câu báo (c) lộ chữ "pending" tiếng Anh |
| CS-02 | Admin từ chối hồ sơ | Admin "Duyệt chủ sân" → mở hồ sơ → "Từ chối" | (a) không lý do; (b) có lý do | (a) "Nhập lý do từ chối."; (b) người nộp thấy "Hồ sơ cần bổ sung" kèm lý do | Pass | (b) "Đã từ chối Sân Kiểm Thử Q7."; tester1 thấy "Hồ sơ cần bổ sung" kèm đúng lý do và nút "Nộp lại hồ sơ" |
| CS-03 | Admin duyệt, chuyển vai trò chủ sân | "Nộp lại hồ sơ" → Admin "Duyệt" → người nộp "Làm mới phiên để chuyển vai trò" → "Mở khu vực quản lý" | Hồ sơ của CS-02 | Có vai trò Chủ sân, ví kinh doanh 0đ, vào được khu quản lý sân | Pass | "Đã duyệt Sân Kiểm Thử Q7."; vai trò `player` + `provider`; ví `business: 0`; "Phiên đã được làm mới…", vào `/manage`. Phiên cũ được mô phỏng bằng cách lưu vai trò chỉ có `player`. Ghi nhận: biểu mẫu nộp lại để trống, không điền sẵn dữ liệu cũ |
| CS-04 | Tạo cơ sở và sân con | "Thêm cơ sở" → nhập, chọn trên bản đồ → "+ Thêm sân" + ảnh → giờ, giá → "Tạo cơ sở" | 1 cơ sở, 2 sân (Sân A, Sân B, mỗi sân 1 ảnh), 06:00–22:00, 80.000đ/giờ | Báo tạo cơ sở và cấu hình hoàn chỉnh; cơ sở xuất hiện trong tìm kiếm | Pass | "Đã tạo cơ sở và cấu hình hoàn chỉnh 2 sân con."; CS-00000340 có trong tìm kiếm công khai, 2 sân, giá từ 80.000đ. Bản đồ tự điền địa chỉ (Nominatim); ảnh sân "Đã tải" |
| CS-05 | Tạo cơ sở thiếu thông tin | "Tạo cơ sở" khi thiếu dữ liệu | (a) chưa có sân con; (b) thiếu vị trí | (a) "Thêm ít nhất một sân con trước khi lưu cơ sở."; (b) báo trường còn thiếu | Pass | (b) "Chọn vị trí cơ sở trên bản đồ."; (a) đúng câu báo |
| CS-06 | Chỉnh giờ vướng lịch đã xác nhận | "Sửa" → giờ đóng Sân A 19:00 → "Lưu thay đổi" → "Xác nhận lưu" | BK-00000331 (21/11 20:00–21:00, đã xác nhận) | Không lưu, liệt kê lịch bị vướng | **Fail** | Không lưu đúng, nhưng câu báo "Giờ hoạt động mới không phủ 1 lượt đặt sân đã xác nhận. Hủy qua BOK-10 trước." **lộ mã nội bộ "BOK-10" và không liệt kê lịch bị vướng**. Lượt đặt chuẩn bị bằng API. Mức thấp |
| CS-07 | Ngừng hoạt động sân | "Tùy chọn Sân A" → "Ngừng hoạt động sân" → "Ngừng hoạt động ngay do sự cố" → lý do → "Xem ảnh hưởng" → tích xác nhận → "Ngừng hoạt động ngay" | Sân A có BK-00000331 (80.000đ) | Hiện số lịch bị hủy, tiền dự kiến hoàn; xác nhận xong lịch bị hủy, khách được hoàn 100% | Pass | Thiếu lý do: "Vui lòng cho biết lý do sự cố."; xem trước "1 lịch bị hủy · 80.000đ dự kiến hoàn"; sau xác nhận BK-00000331 `cancelled`, ví khách +80.000đ, thông báo "Bạn đã nhận được tiền hoàn"; Sân A "NGỪNG HOẠT ĐỘNG" |
| CS-08 | Kích hoạt lại sân | "Tùy chọn Sân A" → "Kích hoạt lại" → "Xác nhận kích hoạt" | Sân của CS-07 | Sân mở lại nhận lịch đặt | Pass | "Đã kích hoạt lại. Những lịch từng bị hủy không được khôi phục."; Sân A "HOẠT ĐỘNG" |

### Tổng hợp và đánh giá kết quả

Bảng 7.8 tổng hợp kết quả theo nhóm chức năng. Cả 49 ca đều đã được chạy, 44 ca đạt, tỉ lệ đạt chung là 89,8%.

Table: Tổng hợp kết quả kiểm thử hệ thống
Widths: 40,12,12,12,12,12
| Nhóm chức năng | Số ca | Pass | Fail | Chưa chạy | Tỉ lệ đạt |
|---|---|---|---|---|---|
| Tài khoản và phân quyền | 4 | 4 | 0 | 0 | 100% |
| Đặt sân, thanh toán, hủy | 12 | 10 | 2 | 0 | 83,3% |
| Ví, rút tiền, tranh chấp giao dịch | 10 | 9 | 1 | 0 | 90,0% |
| Kèo và kết quả trận | 15 | 14 | 1 | 0 | 93,3% |
| Chủ sân và quản lý cơ sở | 8 | 7 | 1 | 0 | 87,5% |
| **Tổng** | **49** | **44** | **5** | **0** | **89,8%** |

Điểm quan trọng nhất là **không có lỗi nào làm sai tiền**. Mọi ca có dòng tiền, gồm thanh toán bằng ví và VietQR, chuyển thiếu và chuyển dư, hoàn theo các mức 100%, 50% và 0%, rút tiền có phí, hoàn khi rút khỏi hoặc hủy kèo, chia khoản tạm giữ theo kết quả trận và hoàn khi sân ngừng hoạt động, đều cho số dư đúng và có bút toán tương ứng. Các quy tắc nghiệp vụ trọng yếu được chặn ở cả giao diện lẫn máy chủ: giữ chỗ trùng, biên thời lượng, điều kiện còn ít nhất 24 giờ khi tạo kèo, đội đủ người, luật tỉ số, căn cứ kháng nghị và chữ ký webhook.

Năm ca không đạt đều là lỗi ở tầng giao diện, được tổng hợp ở Bảng 7.9 theo mức ảnh hưởng.

Table: Các lỗi phát hiện qua kiểm thử hệ thống
Widths: 12,10,56,22
| Mức | Ca | Mô tả | Vị trí |
|---|---|---|---|
| Trung bình | DS-10(a) | Chuyển khoản thiếu: tiền vào ví đúng, nhưng màn thanh toán ẩn nút "Đổi phương thức" suốt lúc chờ tiền và mã QR vẫn đòi đủ số tiền, nên người chơi không trả được phần còn lại bằng số dư; lượt đặt sân hết hạn, tiền vẫn nằm trong ví | Màn thanh toán lượt đặt sân |
| Trung bình | VT-08 | Gắn ảnh bằng chứng làm mất biểu mẫu tranh chấp: lệnh xin địa chỉ tải ảnh kích hoạt việc làm mới dữ liệu, trang hồ sơ thay cả trang bằng màn "Đang tải" | Trang hồ sơ cá nhân |
| Thấp | DS-07 | Bấm "Đổi khung giờ" nhả giữ chỗ đúng nhưng không hiện câu "Đã nhả lượt giữ chỗ…" vì bị ghi đè khi tải lại lịch | Trang đặt sân |
| Thấp | KE-07 | Thông báo nổi chỉ hiện ở lần đầu mỗi lần mở trang; các thông báo sau như "Đã rút khỏi kèo." không hiện | Thành phần thông báo dùng chung |
| Thấp | CS-06 | Chặn chỉnh giờ vướng lịch đúng, nhưng câu báo lộ mã nội bộ "BOK-10" và không liệt kê các lượt đặt sân bị vướng | Câu báo của venue-booking-service |

Ngoài năm lỗi trên, đợt kiểm thử còn ghi nhận một số điểm nhỏ không tính là không đạt vì không sai so với kết quả mong đợi: mã xác minh chưa đủ 6 số vẫn gửi được và nhận câu báo chung (TK-02); câu báo hủy lượt đặt sân chỉ hiện rất ngắn (DS-11, cùng nguyên nhân với VT-08); hộp xác nhận hủy kèo ghi "chỗ sân sẽ được hủy" kể cả với kèo tạo từ lượt đã thanh toán (KE-09); người chưa khai trình độ hỏi gợi ý kèo nhận câu "Trợ lý đang bận" thay vì lời hướng dẫn khai trình độ (KE-10); câu báo hồ sơ chủ sân đã tồn tại lộ chữ "pending" (CS-01); biểu mẫu nộp lại hồ sơ không điền sẵn dữ liệu cũ (CS-03).

Về phần AI, Gemini đọc đúng cả 6 ô tỉ số ở lần đọc đầu (KE-11a). Có lúc nhà cung cấp quá tải và trả lỗi hết thời gian chờ hoặc HTTP 503; khi đó hệ thống chuyển đúng sang bảng nhập tay ở bước khai kết quả và tự thử lại ở bước xét bằng chứng, nên luồng không bị kẹt. Điều này khớp với nguyên tắc "AI lỗi thì hệ thống vẫn chạy" đã đặt ra ở Chương 5.

Đợt kiểm thử có một số giới hạn. Hệ thống chạy trên máy cục bộ với MinIO thay Cloudflare R2 và webhook SePay giả lập, chưa kiểm trên môi trường vận hành. Các ca cần thời gian trôi qua được dời mốc thời gian trong cơ sở dữ liệu thay vì chờ thật. Đợt kiểm thử cũng chưa bao gồm kiểm thử hiệu năng, bảo mật chuyên sâu và kiểm thử trên thiết bị di động.

## Đánh giá kiến trúc microservices

### Thiết lập đo

Hệ thống được chia thành năm service để những phần bận rộn có thể mở rộng riêng. Để biết cái giá của việc chia nhỏ này, nhóm đo chi phí của các lời gọi mạng giữa các thành phần trong đề tài nghiên cứu khoa học thứ hai của cùng nhóm tác giả. Toàn bộ phép đo chạy trên một máy tính xách tay (Intel Core i7-6820HQ, 4 nhân 8 luồng, 7,9 GB bộ nhớ, Windows 10) với mã nguồn đã biên dịch ở chế độ production, PostgreSQL 16, Redis 7 và RabbitMQ 3.13 trong Docker. Dữ liệu gồm 22 kèo đang mở được tạo qua API thật và 270 lượt đặt sân. Bốn nhóm phép đo được thực hiện:

- **Chi phí đi qua gateway:** gửi yêu cầu với tốc độ cố định tới cùng một điểm cuối, một lần qua gateway và một lần gọi thẳng service, mỗi điều kiện lặp ba lần.
- **Gọi theo lô so với gọi từng bản ghi:** lấy ngữ cảnh của N lượt đặt sân từ venue-booking-service bằng một lời gọi theo lô hoặc N lời gọi riêng, với N từ 1 đến 200.
- **Nhân bản service bận nhất:** chạy 1, 2 và 4 bản sao matchmaking-service rồi đo thông lượng của danh sách kèo.
- **Dừng một service:** lần lượt dừng từng service và kiểm tra nhóm chức năng nào vẫn hoạt động.

### Kết quả đo

Ở tải thấp, gateway chỉ cộng thêm khoảng 2 ms vào thời gian phản hồi trung vị: lời gọi kiểm tra sức khỏe mất 1,17 ms khi gọi thẳng và 3,26 ms khi qua gateway. Với danh sách kèo, vốn mất khoảng 42 ms, phần chênh này chỉ khoảng 5%. Tuy nhiên khi giữ tải đều, gateway chịu tốt tới 200 yêu cầu mỗi giây nhưng tới 300 yêu cầu mỗi giây thì 21% yêu cầu bị lỗi, trong khi gateway dùng chưa tới 5% bộ xử lý. Nguyên nhân không nằm ở sức tính toán mà ở thư viện proxy: khi không cấu hình bộ quản lý kết nối, thư viện tắt việc dùng lại kết nối và đóng kết nối sau mỗi phản hồi, khiến hàng chục nghìn kết nối chờ giải phóng dồn lại. Đây là một cấu hình mặc định chưa được thay đổi, có thể sửa mà không cần đổi kiến trúc.

Table: Thời gian lấy ngữ cảnh của N lượt đặt sân (trung vị, ms)
Widths: 16,28,28,28
| N | Gọi từng bản ghi | Gọi theo lô | Tỉ lệ |
|---|---|---|---|
| 1 | 8,8 | 9,6 | 0,92 |
| 10 | 21,0 | 11,2 | 1,87 |
| 50 | 90,6 | 19,1 | 4,75 |
| 100 | 187,1 | 26,3 | 7,12 |
| 200 | 326,5 | 41,1 | 7,94 |

Gọi từng bản ghi tăng gần như tuyến tính, khoảng 1,6 ms cho mỗi bản ghi, trong khi gọi theo lô chỉ tăng khoảng 0,16 ms. Từ 10 bản ghi trở lên, gọi theo lô nhanh hơn 1,9 đến 7,9 lần. Lượng dữ liệu truyền đi gần như bằng nhau, nên phần tiết kiệm đến từ việc giảm số lời gọi.

Kết quả nhân bản cho thấy rõ giới hạn của kiến trúc hiện tại. Thêm bản sao matchmaking-service không làm tăng thông lượng: một bản sao phục vụ khoảng 27 yêu cầu mỗi giây, hai bản sao khoảng 21 đến 30 yêu cầu mỗi giây, còn bốn bản sao chỉ 6 đến 10 yêu cầu mỗi giây với 78% đến 90% yêu cầu bị lỗi. Lý do là mỗi lần lấy danh sách 22 kèo, matchmaking-service gọi account-service 22 lần để lấy tên người tạo kèo, và account-service chỉ chạy một bản sao. Thêm bản sao matchmaking chỉ dồn thêm lời gọi vào account-service. Mã nguồn đã có sẵn hàm lấy tên theo lô, nhưng danh sách kèo chưa dùng tới.

Table: Nhóm chức năng còn hoạt động khi dừng một service
Widths: 26,22,30,22
| Service bị dừng | Nhóm còn hoạt động | Hỏng theo | Khởi động lại (s) |
|---|---|---|---|
| account | 3/5 | Danh sách kèo | 1,0 |
| venue-booking | 3/5 | Danh sách kèo | 1,0 |
| finance | 4/5 | Không | 0,9 |
| matchmaking | 4/5 | Không | 1,8 |
| community | 4/5 | Không | 1,8 |

Dừng một service không bao giờ làm sập toàn bộ hệ thống: trung bình 3,6/5 nhóm chức năng vẫn hoạt động, yêu cầu tới service bị dừng nhận mã 502 từ gateway. Danh sách kèo hỏng theo khi account-service hoặc venue-booking-service dừng, vì nó gọi đồng bộ cả hai mà không có phương án dự phòng. Tóm lại, việc mở rộng một service chỉ có lợi khi các service mà nó gọi đồng bộ cũng theo kịp; các luồng tiền vốn đi qua sự kiện bất đồng bộ không bị ảnh hưởng theo cách này.

### Các phép đo bổ sung

Trước đó, ngày 20 và 21/08/2026, nhóm có một đợt đo nhanh trên máy cục bộ ở chế độ phát triển với phiên bản mã nguồn của thời điểm đó. Các con số ở Bảng 7.12 chỉ mang tính tham khảo về thứ tự độ lớn, nhưng cho thấy một số đặc điểm mà đợt đo chính không đề cập, như khả năng giữ kết nối WebSocket và việc kiểm tra chữ ký webhook.

Table: Kết quả đo bổ sung tại máy cục bộ (20–21/08/2026)
Widths: 30,40,30
| Hạng mục | Cách đo | Kết quả |
|---|---|---|
| Kênh ghép kèo nhanh | 500 client Socket.IO kết nối đồng thời, 200 mẫu đo thời gian khứ hồi | Giữ được 500 kết nối, thời gian khứ hồi trung vị 1,1 ms |
| Khả năng truy cập các service | 100 vòng gọi kiểm tra sức khỏe tới 6 service qua gateway | 600/600 lượt thành công |
| Kiểm tra chữ ký webhook | 15.000 lượt kiểm tra với dữ liệu hợp lệ, chữ ký giả và nội dung bị sửa (5.000 lượt mỗi nhóm) | Dữ liệu hợp lệ được chấp nhận; chữ ký giả và nội dung bị sửa đều bị từ chối |
| Dung lượng giao diện | Bản build production của Web App | 800,6 KB chưa nén, 245,7 KB khi nén gzip |
| Lọc sân còn trống | Bộ dữ liệu 50 cơ sở, 200 sân con | Số lượt truy vấn cơ sở dữ liệu giảm từ 450 xuống 1 nhờ lọc theo quan hệ ngay trong truy vấn Prisma |

## Đối chiếu với mục tiêu

### Mức độ hoàn thành mục tiêu

Bảng 7.13 đối chiếu từng mục tiêu cụ thể ở Chương 1 với kết quả thực tế.

Table: Mức độ hoàn thành các mục tiêu cụ thể
Widths: 30,50,20
| Mục tiêu | Kết quả | Mức độ |
|---|---|---|
| Khảo sát nhu cầu và nền tảng hiện có | Khảo sát 50 người (37 người đang chơi), khảo sát hai nền tảng Pengo, GiaoLuuCauLong.com; sáu phát hiện được chuyển thành quyết định thiết kế | Đạt |
| Phân tích, mô hình hóa nghiệp vụ | 5 sơ đồ BPMN, sơ đồ phân rã chức năng, DFD mức 0, sơ đồ use case tổng quát với 33 use case, 11 đặc tả chi tiết kèm sơ đồ hoạt động và sơ đồ tuần tự, 13 đặc tả rút gọn | Đạt |
| Thiết kế theo kiến trúc microservices | 5 service nghiệp vụ và API Gateway, mỗi service một schema, 82 model dữ liệu, giao tiếp qua REST và sự kiện với outbox | Đạt; đo đạc chỉ ra điểm nghẽn ở gateway và danh sách kèo |
| Phân hệ tài chính | Sổ cái kế toán kép, thanh toán VietQR và ví, hoàn tiền theo chính sách, rút tiền, đối soát SePay, tranh chấp giao dịch | Đạt, còn một số hạn chế ở Bảng 7.14 |
| Phân hệ kèo đấu | Kèo giao lưu và xếp hạng, ký quỹ, Player Passport với Glicko-2, mùa giải theo Elo, chương trình thưởng, ghép kèo nhanh | Đạt |
| Tích hợp AI có kiểm soát | AI đọc ảnh bảng tỉ số với chuỗi dự phòng, tranh chấp hai tầng có RAG, gợi ý kèo, trợ lý chăm sóc khách hàng; đã đo trên 130 ảnh thật từ 39 trận và 24 ca tranh chấp | Đạt; trợ lý còn hẹp |
| Kiểm thử và triển khai | 993 ca kiểm thử tự động đều đạt; 49 ca kiểm thử hệ thống, 44 đạt; hệ thống chạy trên Railway và Vercel | Đạt; còn 5 lỗi giao diện, E2E chưa chạy lại |

### So sánh với các nền tảng hiện có

Đối chiếu lại Bảng 1.6, hệ thống đã lấp được phần lớn khoảng trống mà nhóm xác định ở lớp vận hành sân và giao dịch: người chơi đặt sân theo lịch trống thực tế, thanh toán trực tuyến, được hoàn tiền tự động theo chính sách; chủ sân có công cụ quản lý lịch, giá, doanh thu và rút tiền; kèo đấu có ký quỹ và có quy trình chốt kết quả công bằng. Đợt kiểm thử hệ thống cho thấy các luồng này chạy được trọn vẹn trên giao diện, không chỉ ở mức API. Tuy nhiên, cần nhìn nhận rằng Pengo và GiaoLuuCauLong.com là các nền tảng đã có người dùng thật và cộng đồng đang hoạt động, trong khi hệ thống của nhóm mới chạy với dữ liệu thử nghiệm. Lợi thế về tính năng chỉ có ý nghĩa khi được kiểm chứng bằng việc vận hành với chủ sân và người chơi thật.

## Ưu điểm và hạn chế

### Ưu điểm

- **Tiền được quản lý chặt chẽ.** Mọi thay đổi số dư đều qua sổ cái chỉ ghi thêm, hoàn tiền đảo đúng ba vế, sự kiện được xử lý một lần duy nhất. Các ca kiểm thử về tiền chạy trên cơ sở dữ liệu thật, và đợt kiểm thử hệ thống không phát hiện lỗi nào làm sai tiền.
- **Chống đặt trùng ở tầng cơ sở dữ liệu.** Ràng buộc loại trừ bảo đảm không có hai lượt giữ chỗ hay hai lượt đặt sân đã xác nhận chồng giờ trên cùng một sân, kể cả khi mã nguồn có sai sót.
- **AI được đặt đúng chỗ và được đo.** AI giúp giảm việc gõ tay và giảm tải cho Admin, nhưng không có quyền quyết định bên thắng hay số tiền. Số liệu đo cho thấy chính sách xếp mức giảm số ảnh đọc sai được tự chốt từ 19 xuống 7, và RAG tăng số ca công bố đúng từ 3/16 lên 13/16 mà không công bố sai bên thắng lần nào. Khi AI lỗi, hệ thống vẫn hoạt động.
- **Kiến trúc chịu lỗi cục bộ.** Dừng một service không làm sập toàn bộ hệ thống; muốn thay hay thêm nhà cung cấp AI chỉ cần đổi cấu hình.
- **Bám sát nhu cầu khảo sát.** Ba chức năng được người chơi đánh giá cần thiết nhất là hoàn tiền tự động khi hủy lịch (83,8%), gửi khiếu nại khi sân không đúng mô tả (81,1%) và tìm sân trên bản đồ kèm lịch trống (78,4%). Cả ba đều đã được hiện thực, dù khiếu nại hiện mới áp dụng cho lượt đặt sân thanh toán bằng VietQR.

### Hạn chế về chức năng

Trong quá trình đặc tả use case từ mã nguồn và qua đợt kiểm thử hệ thống, nhóm ghi nhận một số hạn chế còn tồn tại. Các hạn chế đánh dấu "kiểm thử" đã được tái hiện trên giao diện; các hạn chế còn lại được suy ra từ việc đọc mã nguồn.

Table: Các hạn chế chức năng còn tồn tại
Widths: 22,56,22
| Chức năng | Hạn chế | Nguồn |
|---|---|---|
| Thanh toán lượt đặt sân | Chuyển khoản thiếu thì không trả được phần còn lại bằng số dư (DS-10a); nếu rời trang đặt sân khi chưa thanh toán xong thì không có lối quay lại để thanh toán tiếp | Kiểm thử; mã nguồn |
| Tranh chấp giao dịch | Gắn ảnh bằng chứng làm mất biểu mẫu (VT-08); chỉ lượt đặt sân thanh toán bằng VietQR mới gửi được tranh chấp | Kiểm thử; mã nguồn |
| Thông báo trên giao diện | Một số câu báo không hiện hoặc hiện quá ngắn (DS-07, KE-07, DS-11); câu báo chỉnh giờ lộ mã nội bộ (CS-06) | Kiểm thử |
| Đối soát rút tiền | Trường hợp chi thiếu và chi vượt mới có ở API, chưa thao tác được trên giao diện Admin; nếu người dùng hủy yêu cầu đúng lúc Admin vừa chuyển tiền thì giao dịch tiền ra không còn yêu cầu để gán | Mã nguồn |
| Duyệt chủ sân | Nộp lại hồ sơ không báo cho Admin; chưa lưu Admin nào đã ra quyết định; biểu mẫu nộp lại không điền sẵn dữ liệu cũ | Mã nguồn; kiểm thử |
| Tạo cơ sở | Trình tạo cơ sở gọi lần lượt nhiều API, lỗi giữa chừng để lại cơ sở cấu hình dở; chỉ hỗ trợ một mức giá cho cả ngày khi tạo | Mã nguồn |
| Hiệu năng | Gateway đóng kết nối sau mỗi yêu cầu, lỗi ở 300 yêu cầu mỗi giây; danh sách kèo gọi account-service từng bản ghi | Đo đạc |
| Trợ lý chăm sóc khách hàng | Mới hỗ trợ chính sách hủy sân và tra cứu lượt đặt sân của chính người hỏi | Mã nguồn |
| Bản đồ nhiệt cho chủ sân | Đã đặc tả nhưng chưa hiện thực | Phạm vi |

### Hạn chế về phương pháp đánh giá

- **Khảo sát:** mẫu gồm 50 người, trong đó 37 người đang chơi cầu lông trả lời phần câu hỏi về thói quen và chức năng. Mẫu được chọn theo hình thức thuận tiện qua các kênh của nhóm, một nửa là sinh viên, 72% sống tại Thành phố Hồ Chí Minh và chưa có chủ sân tham gia. Kết quả vì vậy chỉ phản ánh xu hướng của nhóm người chơi trẻ, chưa đại diện cho toàn bộ thị trường.
- **Độ chính xác AI:** đo trên 130 ảnh lấy từ Internet (đáp án được người thứ hai chấm mù để đối chiếu) và 24 ca tranh chấp tổng hợp do một người chọn và chấm; chưa đo trên ảnh chụp thật từ các trận đấu trên nền tảng.
- **Kiểm thử:** kiểm thử hệ thống chạy trên máy cục bộ với webhook SePay giả lập; bộ kịch bản E2E có sẵn nhưng chưa chạy lại ở phiên bản cuối.
- **Hiệu năng:** số đo được thực hiện trên một máy tính xách tay, chưa có số liệu tải thực tế trên môi trường vận hành.
- **Người dùng thật:** hệ thống chưa được vận hành thử với chủ sân và người chơi thật, nên chưa có đánh giá về mức độ hài lòng sau khi sử dụng.
