# PHÂN TÍCH YÊU CẦU

Chương này phân tích yêu cầu của hệ thống từ góc nhìn nghiệp vụ. Phần đầu mô tả các quy trình chính bằng BPMN, sau đó trình bày mô hình chức năng của hệ thống bằng sơ đồ phân rã chức năng và sơ đồ luồng dữ liệu mức 0. Tiếp theo là các tác nhân, quyền hạn và danh sách use case. Phần trọng tâm là đặc tả chi tiết 11 use case có nhiều quy tắc nghiệp vụ và liên quan trực tiếp đến tiền, mỗi use case kèm sơ đồ hoạt động. Cuối chương tổng hợp các use case còn lại, các quy tắc nghiệp vụ và yêu cầu phi chức năng. Các yêu cầu trong chương được đối chiếu với những phát hiện từ khảo sát ở mục 1.2.

## Quy trình nghiệp vụ

### Quy trình tổng quát

Quy trình tổng quát mô tả hành trình từ lúc chủ sân đưa sân lên nền tảng cho đến khi doanh thu về tài khoản ngân hàng của chủ sân, với năm bên tham gia: chủ sân, Admin, hệ thống, người chơi và cổng SePay. Chủ sân nộp hồ sơ và được Admin duyệt; sau khi được cấp vai trò và ví kinh doanh, chủ sân tạo cơ sở, sân con, giờ mở và biểu giá. Người chơi tìm sân, được hệ thống giữ chỗ 10 phút và thanh toán bằng ví hoặc VietQR. Nếu tiền về trong thời hạn, booking được xác nhận, 90% giá trị ghi vào ngăn "chờ" của ví kinh doanh và 10% là phí nền tảng. Người chơi có thể chơi bình thường hoặc biến booking thành kèo. Hai mươi bốn giờ sau khi ca kết thúc, nếu không có tranh chấp, doanh thu được chuyển sang khả dụng để chủ sân rút về ngân hàng. Vì quy trình trải dài theo chiều ngang, sơ đồ ở Hình 3.1 được chia thành ba đoạn xếp từ trên xuống, đoạn sau nối tiếp đoạn trước; các sơ đồ BPMN còn lại trong mục này cũng được trình bày theo cách đó.

![Sơ đồ BPMN quy trình tổng quát của hệ thống](ai-notes/thesis-build/bpmn-png/BPMN-tongquat.png){"maxHcm":20}

### Quy trình đặt sân, thanh toán và hoàn tiền

Quy trình bắt đầu khi người chơi chọn sân con và các khung giờ liền nhau. Hệ thống kiểm tra slot (không ở quá khứ, sân không bị khóa lịch, không vướng lịch khác) và tính tiền theo biểu giá. Nếu người chơi có lịch cá nhân trùng giờ, hệ thống chỉ cảnh báo chứ không chặn, vì người chơi có thể đặt hộ người khác. Sau khi giữ chỗ, người chơi trả bằng số dư ví hoặc chuyển khoản VietQR. Trường hợp tiền về sau khi hết hạn giữ chỗ, booking không được khôi phục và toàn bộ tiền được cộng vào ví của người chơi.

Sau khi booking được xác nhận, người chơi có thể hủy trước giờ chơi và được hoàn tiền theo chính sách đã chụp lại tại thời điểm đặt: còn từ 24 giờ trở lên hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn. Nếu chủ sân hủy thì luôn hoàn 100%. Khoản hoàn được ghi đồng thời vào ba ví: ví cá nhân tăng, ví kinh doanh giảm 90% và ví nền tảng giảm 10% số tiền hoàn.

![Sơ đồ BPMN quy trình đặt sân, thanh toán, hủy và hoàn tiền](ai-notes/thesis-build/bpmn-png/BPMN-datsanthanhtoan-hoantien.png){"maxHcm":20}

### Quy trình vòng đời kèo đấu

Kèo đấu được tạo từ một khung giờ đang giữ chỗ hoặc một booking đã thanh toán, với điều kiện còn ít nhất 24 giờ tới giờ chơi. Chủ kèo chọn chế độ giao lưu hoặc xếp hạng, đánh đơn hoặc đánh đôi, tỷ lệ chia tiền sân giữa đội thua và đội thắng (5:5, 6:4 hoặc 7:3) và thể thức BO3 hoặc BO5. Hệ thống tính hạn chốt kèo và số tiền mỗi chỗ phải nộp. Người tham gia tự tìm kèo hoặc nhờ AI gợi ý, chọn đội và nộp ký quỹ. Tới hạn chốt, nếu đủ người và đủ tiền thì hệ thống trả tiền sân và giữ phần còn lại chờ kết quả; nếu thiếu thì hủy kèo và hoàn ký quỹ. Sau trận, kết quả được khai bằng ảnh và xử lý theo quy trình kết quả trận; tiền tạm giữ được trả cho đội thắng, hoặc chia đều nếu không có kết quả.

![Sơ đồ BPMN vòng đời kèo đấu](ai-notes/thesis-build/bpmn-png/BPMN-vongdoikeo.png){"maxHcm":20}

### Quy trình rút tiền và đối soát

Vì SePay không có API chi hộ, việc chuyển tiền ra ngân hàng do Admin thực hiện thủ công. Người dùng gửi yêu cầu rút, số tiền được chuyển từ khả dụng sang tạm giữ và hệ thống sinh một mã rút dạng `WD...`. Admin chuyển khoản với nội dung là mã rút; khi ngân hàng báo tiền ra, SePay gửi webhook và hệ thống tự khớp theo mã và số tiền. Giao dịch không khớp được đưa vào hàng chờ đối soát để Admin gán thủ công, xử lý chi thiếu, chi vượt hoặc đánh dấu ngoài phạm vi. Nhờ vậy mọi khoản tiền đi qua tài khoản ngân hàng của nền tảng đều được giải trình.

![Sơ đồ BPMN quy trình rút tiền và đối soát SePay](ai-notes/thesis-build/bpmn-png/BPMN-ruttien-doisoat.png){"maxHcm":20}

### Quy trình trở thành chủ sân

Người chơi muốn kinh doanh sân nộp hồ sơ gồm tên tổ chức và thông tin liên hệ. Admin xem hồ sơ trong hàng chờ và duyệt hoặc từ chối kèm lý do; hồ sơ bị từ chối có thể nộp lại. Khi hồ sơ được duyệt, hai việc diễn ra song song qua sự kiện `ProviderApproved`: finance-service tạo ví kinh doanh và account-service cộng thêm vai Chủ sân cho tài khoản, trong khi tài khoản vẫn giữ vai Người chơi.

![Sơ đồ BPMN quy trình trở thành chủ sân](ai-notes/thesis-build/bpmn-png/BPMN-trothanhchusan.png){"maxHcm":20}

## Mô hình chức năng

### Sơ đồ phân rã chức năng

Hình 3.6 phân rã chức năng tổng thể của nền tảng thành tám nhóm theo miền nghiệp vụ và theo vai trò. Năm nhóm đầu phục vụ người chơi: tài khoản, tìm và đặt sân, thanh toán và ví, kèo đấu, kết quả và xếp hạng. Nhóm thứ sáu gồm các chức năng cộng đồng và hỗ trợ. Hai nhóm cuối dành cho chủ sân và Admin. Mỗi chức năng lá ứng với một hoặc một phần của một use case ở mục 3.4, nhờ đó có thể kiểm tra rằng không có chức năng nào nằm ngoài danh sách use case.

![Sơ đồ phân rã chức năng của nền tảng COURTIN](docs/assets/Phan-ra-chuc-nang.png)

Cách chia nhóm này cũng gần với cách chia service ở Chương 4. Tài khoản thuộc account-service; tìm sân, đặt sân và quản lý sân thuộc venue-booking-service; thanh toán và ví thuộc finance-service; kèo đấu, kết quả và xếp hạng thuộc matchmaking-service; cộng đồng và hỗ trợ thuộc community-service. Nhóm quản trị không có service riêng mà trải trên cả năm service, vì mỗi service tự cung cấp các chức năng quản trị cho dữ liệu của mình.

### Sơ đồ luồng dữ liệu mức 0

Sơ đồ luồng dữ liệu mức 0 ở Hình 3.7 coi toàn bộ nền tảng là một tiến trình duy nhất và thể hiện các luồng dữ liệu trao đổi với sáu tác nhân ngoài. Ba tác nhân là con người: Người chơi, Chủ sân và Admin. Ba tác nhân còn lại là hệ thống bên ngoài: SePay gửi thông báo giao dịch tiền vào và tiền ra qua webhook, dịch vụ AI nhận ảnh bảng tỉ số, hồ sơ tranh chấp và câu hỏi chăm sóc khách hàng, còn dịch vụ email nhận yêu cầu gửi mã xác minh và mã đặt lại mật khẩu.

![Sơ đồ luồng dữ liệu mức 0 của nền tảng COURTIN](docs/assets/DFD-muc-0.png)

Sơ đồ cho thấy hai đặc điểm của ranh giới hệ thống. Thứ nhất, luồng với SePay chỉ có một chiều đi vào: hệ thống không gọi SePay để chuyển tiền hay hoàn tiền, vì SePay không cung cấp các API này. Mọi khoản chi ra ngân hàng đều do Admin thực hiện, và hệ thống chỉ biết qua thông báo tiền ra. Thứ hai, dữ liệu gửi tới dịch vụ AI được giới hạn ở mức cần thiết cho từng nhiệm vụ: ảnh bảng tỉ số để đọc tỉ số, văn bản luật cùng tỉ số đã đọc để soạn phán quyết, câu hỏi cùng các câu trả lời ứng viên để trợ lý chọn câu phù hợp. Mô hình phán quyết không nhận ảnh gốc và không nhận điểm uy tín của người chơi. Đây là một phần cách nhóm đáp ứng mối lo về dữ liệu cá nhân mà 72% người trả lời khảo sát đã nêu.

## Tác nhân và phân quyền

### Danh sách tác nhân

Table: Danh sách tác nhân của hệ thống
Widths: 18,14,68
| Tác nhân | Loại | Mô tả |
|---|---|---|
| Khách | Chính | Người chưa đăng nhập. Xem sân, kèo, bảng xếp hạng, chương trình thưởng và bài viết công khai; đăng ký tài khoản. |
| Người chơi | Chính | Kế thừa Khách. Đặt sân, thanh toán, quản lý ví, tạo và tham gia kèo, khai kết quả, quản lý Player Passport, tham gia cộng đồng, gửi ticket, chat với trợ lý AI. |
| Chủ sân | Chính | Vai trò được cộng thêm cho tài khoản người chơi sau khi hồ sơ được duyệt. Quản lý cơ sở, sân con, lịch, biểu giá, booking, doanh thu và rút tiền. Muốn dùng chức năng người chơi thì chuyển vai trò. |
| Admin | Chính | Quản trị nền tảng: quản lý tài khoản, duyệt chủ sân, xử lý rút tiền, đối soát SePay, phân xử tranh chấp, kiểm duyệt nội dung, quản lý mùa giải và chương trình thưởng. |
| HTTT SePay | Phụ (hệ thống) | Cổng theo dõi giao dịch ngân hàng, gửi webhook tiền vào và tiền ra có chữ ký HMAC-SHA256. |
| AI (Gemini) | Phụ (hệ thống) | Chuỗi mô hình ngôn ngữ lớn: đọc ảnh bảng tỉ số, soạn phán quyết tạm cho tranh chấp kết quả, giải thích gợi ý kèo và trả lời trợ lý CSKH. |
| Bộ hẹn giờ hệ thống | Phụ (hệ thống) | Các tác vụ nền định kỳ: nhả giữ chỗ hết hạn, chốt kèo tại hạn chốt, tự chốt kết quả khi hết hạn phản hồi, chuyển doanh thu sang khả dụng. |

### Ma trận phân quyền

Ma trận dưới đây tóm tắt quyền của từng tác nhân theo phân hệ. Ký hiệu "Xem" là chỉ được đọc, "Thao tác" là được tạo hoặc thay đổi dữ liệu của chính mình, "Quản trị" là được xử lý dữ liệu của người khác.

Table: Ma trận phân quyền theo phân hệ
Widths: 26,14,20,20,20
| Phân hệ | Khách | Người chơi | Chủ sân | Admin |
|---|---|---|---|---|
| Tài khoản, hồ sơ, thông báo | Đăng ký | Thao tác | Thao tác | Quản trị (khóa, mở khóa) |
| Tìm sân, xem lịch trống | Xem | Xem | Xem | Xem |
| Đặt sân, hủy booking | – | Thao tác | Quản trị booking của cơ sở mình | Quản trị (hủy booking) |
| Cơ sở, sân con, lịch, giá | – | – | Thao tác | Quản trị (ngừng hoạt động) |
| Thanh toán, ví, rút tiền | – | Thao tác (ví cá nhân) | Thao tác (ví kinh doanh) | Quản trị (chi tiền, đối soát) |
| Tranh chấp giao dịch | – | Gửi | Nhận thông báo | Quản trị (phân xử) |
| Kèo đấu, kết quả trận | Xem | Thao tác | – | Quản trị (phúc thẩm) |
| Passport, xếp hạng, thưởng | Xem | Thao tác | – | Quản trị (mùa giải, thưởng) |
| Cộng đồng, ticket | Xem bài viết | Thao tác | – | Quản trị (kiểm duyệt, phản hồi) |
| Trợ lý AI | – | Thao tác | – | – |

## Mô hình use case

### Sơ đồ use case tổng quát

Hình 3.8 trình bày sơ đồ use case tổng quát của hệ thống. Người chơi kế thừa Khách vì mọi chức năng công khai đều dùng được khi đã đăng nhập. Chủ sân và Admin không kế thừa Người chơi: theo thiết kế, một tài khoản có thể giữ đồng thời nhiều vai trò, nhưng mỗi phiên làm việc chỉ dùng một vai và người dùng phải chuyển vai trò để dùng chức năng tương ứng. Hầu hết use case của Người chơi, Chủ sân và Admin đều bao gồm (include) use case Đăng nhập.

![Sơ đồ use case tổng quát của hệ thống](docs/assets/Use Case Badminton-Booking-Platform.jpg){"maxHcm":15}

### Danh sách use case

Hệ thống có 33 use case. Dựa trên độ phức tạp nghiệp vụ, mức độ liên quan đến tiền và số tác nhân tham gia, nhóm phân thành ba mức: mức A được đặc tả đầy đủ kèm sơ đồ hoạt động và sơ đồ tuần tự; mức B được đặc tả rút gọn; mức C là các chức năng tra cứu đơn giản, chỉ mô tả trong danh sách. Một số use case của Admin được gộp vào đặc tả mức A của luồng tương ứng.

Table: Danh sách use case và mức đặc tả
Widths: 9,37,24,10,20
| Mã | Tên use case | Tác nhân | Mức | Ghi chú |
|---|---|---|---|---|
| UC01 | Đăng ký tài khoản | Khách | C | Xác thực email |
| UC02 | Tìm kiếm và xem sân | Khách | C | Danh sách, bản đồ, lịch trống |
| UC03 | Xem kèo đấu | Khách | C | |
| UC04 | Xem bảng xếp hạng và chương trình thưởng | Khách | C | |
| UC05 | Xem bài viết cộng đồng | Khách | C | |
| UC06 | Đăng nhập | Người chơi, Chủ sân, Admin | B | Email/mật khẩu, Google |
| UC07 | Quản lý hồ sơ cá nhân | Người chơi, Chủ sân, Admin | B | Chuyển vai trò |
| UC08 | Xem thông báo | Người chơi, Chủ sân, Admin | B | Thời gian thực |
| UC09 | Đặt sân | Người chơi | A | Giữ chỗ 10 phút |
| UC10 | Hủy booking và hoàn tiền | Người chơi | A | |
| UC11 | Thanh toán | Người chơi, SePay | A | Ví, VietQR |
| UC12 | Quản lý ví và rút tiền | Người chơi, Chủ sân | A | Gộp UC30 |
| UC13 | Gửi tranh chấp giao dịch | Người chơi | A | Gộp phần giao dịch của UC31 |
| UC14 | Tạo và quản lý kèo | Người chơi | A | |
| UC15 | Tham gia / rút khỏi kèo | Người chơi, AI | A | Gợi ý kèo bằng AI |
| UC16a | Khai kết quả bằng ảnh và tự chốt | Người chơi, AI | A | |
| UC16b | Giải quyết tranh chấp kết quả trận | Người chơi, AI, Admin | A | Gộp phần kết quả của UC31 |
| UC17 | Đánh giá sau trận | Người chơi | B | |
| UC18 | Quản lý Player Passport | Người chơi | B | |
| UC19 | Nhận thưởng | Người chơi | B | |
| UC20 | Đăng bài và bình luận | Người chơi | B | Báo cáo vi phạm |
| UC21 | Gửi ticket hỗ trợ | Người chơi | B | |
| UC22 | Chat với trợ lý AI | Người chơi, AI | B | |
| UC23 | Đăng ký làm chủ sân | Người chơi | A | Gộp UC29 |
| UC24 | Quản lý cơ sở và sân con | Chủ sân | A | |
| UC25 | Quản lý booking và lịch sân | Chủ sân | B | |
| UC26 | Quản lý doanh thu và rút tiền | Chủ sân | B | |
| UC28 | Quản lý tài khoản | Admin | C | Khóa, mở khóa |
| UC29 | Duyệt hồ sơ chủ sân | Admin | A | Đặc tả cùng UC23 |
| UC30 | Xử lý rút tiền và đối soát SePay | Admin, SePay | A | Đặc tả cùng UC12 |
| UC31 | Xử lý tranh chấp và phúc thẩm kết quả kèo | Admin | A | Đặc tả cùng UC13, UC16b |
| UC32 | Kiểm duyệt nội dung và xử lý ticket | Admin | B | |
| UC33 | Quản lý mùa giải và chương trình thưởng | Admin | B | |

Việc chọn mức đặc tả cũng dựa trên kết quả khảo sát ở mục 1.2.4. Ba chức năng được người chơi đánh giá cần thiết nhất là hoàn tiền tự động khi hủy lịch (83,8%), gửi khiếu nại khi sân không đúng mô tả (81,1%) và tìm sân trên bản đồ kèm lịch trống (78,4%). Ba chức năng này lần lượt nằm trong UC10, UC13 và UC09, đều thuộc mức A. Chức năng khai kết quả bằng ảnh có AI đọc tỉ số (70,3%) và kèo có ký quỹ (64,9%) cũng được đặc tả ở mức A, vì chúng liên quan trực tiếp tới tiền ký quỹ của người chơi. Ngược lại, trợ lý AI (62,2%) có mức cần thiết thấp nhất và phạm vi hiện thực còn hẹp nên được xếp ở mức B.

## Đặc tả chi tiết các use case chính

Phần này trình bày đặc tả của 11 use case mức A. Mỗi đặc tả được viết thành một bảng theo cùng một mẫu: tên use case, tiền điều kiện, hậu điều kiện, tác nhân chính và phụ, luồng chính chia cột theo tác nhân (mỗi dòng một thao tác), cùng các luồng thay thế và ngoại lệ đánh số theo bước rẽ nhánh. Câu chữ dùng thuật ngữ nghiệp vụ; tên nút và câu thông báo được giữ nguyên văn trong ngoặc kép đúng như trên giao diện. Sau mỗi bảng đặc tả là sơ đồ hoạt động của use case, được vẽ trực tiếp từ đặc tả nên hai bên khớp nhau từng bước.

### UC09 – Đặt sân

Đặt sân là use case mở đầu cho phần lớn dòng tiền của hệ thống. Người chơi chọn sân con, ngày và các khung giờ liền nhau; hệ thống giữ chỗ 10 phút, tạo lượt đặt sân chờ thanh toán rồi chuyển sang UC11 Thanh toán. Bước giữ chỗ chạy trong một giao dịch có khóa, và ràng buộc loại trừ của cơ sở dữ liệu bảo đảm hai người không thể cùng giữ một khung giờ, kể cả khi bấm trong cùng một giây.

@spec docs/thesis/use-cases/thesis-short/UC09-dat-san.md

![Sơ đồ hoạt động UC09 – Đặt sân](docs/assets/Active-Diagram/Active-Diagram-AD-009 — UC09 Đặt sân.drawio.png)

### UC11 – Thanh toán

Thanh toán là use case dùng chung cho UC09, UC14, UC15 và chức năng nạp tiền. Người chơi trả một khoản đang chờ, như lượt đặt sân, ký quỹ kèo hay phần đóng góp của chủ kèo, bằng số dư ví cá nhân hoặc chuyển khoản VietQR. Với VietQR, hệ thống không chờ người chơi xác nhận mà dựa vào webhook có chữ ký của SePay; mọi trường hợp tiền về dư, thiếu hoặc muộn đều được ghi vào ví nên người chơi không mất tiền.

@spec docs/thesis/use-cases/thesis-short/UC11-thanh-toan.md

![Sơ đồ hoạt động UC11 – Thanh toán](docs/assets/Active-Diagram/Active-Diagram-AD-011 — UC11 Thanh toán.drawio.png)

### UC10 – Hủy lượt đặt sân và hoàn tiền

Người chơi tự hủy một lượt đặt sân đã xác nhận trước giờ chơi. Mức hoàn được tính theo chính sách đã chụp lại tại thời điểm đặt, nên không bị ảnh hưởng nếu chính sách thay đổi sau đó. Khoản hoàn được ghi đồng thời vào ba ví: ví cá nhân của người chơi tăng, ngăn chờ của ví kinh doanh giảm 90% và ví nền tảng giảm 10% số tiền hoàn.

@spec docs/thesis/use-cases/thesis-short/UC10-huy-booking-hoan-tien.md

![Sơ đồ hoạt động UC10 – Hủy lượt đặt sân và hoàn tiền](docs/assets/Active-Diagram/Active-Diagram-AD-010 — UC10 Hủy lượt đặt sân và hoàn tiền.drawio.png)

### UC13 – Gửi và xử lý tranh chấp giao dịch

Trong 24 giờ sau khi ca chơi kết thúc, người chơi có thể gửi tranh chấp về lượt đặt sân, chẳng hạn khi sân không đúng mô tả. Từ lúc tranh chấp được tạo, doanh thu của đúng lượt đặt sân đó bị giữ lại ở ngăn chờ, không được chuyển sang khả dụng cho chủ sân. Admin xem bằng chứng và quyết định hoàn toàn bộ, hoàn một phần hoặc bác tranh chấp; mọi quyết định bắt buộc có lý do và được ghi kiểm toán.

@spec docs/thesis/use-cases/thesis-short/UC13-tranh-chap-giao-dich.md

![Sơ đồ hoạt động UC13 – Gửi và xử lý tranh chấp giao dịch](docs/assets/Active-Diagram/Active-Diagram-AD-013 — UC13 Gửi và xử lý tranh chấp giao dịch.drawio.png)

### UC14 – Tạo và quản lý kèo

Chủ kèo biến một khung giờ sân của mình thành kèo đấu và chọn cấu hình: chế độ giao lưu hoặc xếp hạng, đánh đơn hoặc đánh đôi, tỷ lệ chia tiền sân, thể thức và khoảng trình độ. Hệ thống khóa cấu hình, tính số tiền mỗi chỗ và hạn chốt kèo. Sau khi mở, chủ kèo có thể mời đồng đội, chỉnh khoảng trình độ hoặc hủy kèo trước hạn chốt.

@spec docs/thesis/use-cases/thesis-short/UC14-tao-va-quan-ly-keo.md

![Sơ đồ hoạt động UC14 – Tạo và quản lý kèo](docs/assets/Active-Diagram/Active-Diagram-AD-014 — UC14 Tạo và quản lý kèo.drawio.png)

### UC15 – Tham gia / rút khỏi kèo

Người chơi tìm kèo đang mở bằng bộ lọc hoặc nhờ AI gợi ý, chọn đội còn chỗ, giữ chỗ 10 phút và nộp ký quỹ. Trước hạn chốt, người chơi được rút khỏi kèo và nhận lại toàn bộ ký quỹ; sau hạn chốt thì không rút được nữa. Khi nhiều người cùng tranh chỗ cuối, khóa theo mã kèo bảo đảm người giữ chỗ trước thắng.

@spec docs/thesis/use-cases/thesis-short/UC15-tham-gia-keo.md

![Sơ đồ hoạt động UC15 – Tham gia / rút khỏi kèo](docs/assets/Active-Diagram/Active-Diagram-AD-015 — UC15 Tham gia _ rút khỏi kèo.drawio.png)

### UC16a – Khai kết quả trận bằng ảnh và tự chốt

Sau giờ chơi, một thành viên của kèo chụp ảnh bảng tỉ số và gửi lên. AI đọc ảnh thành tỉ số từng set; hệ thống kiểm tra luật, xếp mức tin cậy, suy ra bên thắng bằng mã nguồn và mở cửa sổ phản hồi cho đội kia. Đội kia đồng ý, hoặc hết hạn mà không ai phản đối, thì hệ thống tự chốt kết quả, chia tiền tạm giữ và cập nhật điểm.

@spec docs/thesis/use-cases/thesis-short/UC16a-khai-ket-qua-bang-anh.md

![Sơ đồ hoạt động UC16a – Khai kết quả trận bằng ảnh và tự chốt](docs/assets/Active-Diagram/Active-Diagram-AD-016a — UC16a Khai kết quả trận bằng ảnh và tự chốt.drawio.png)

### UC16b – Giải quyết tranh chấp kết quả trận

Khi đội kia phản đối kết quả, hệ thống mở tranh chấp hai tầng. Tầng 1 xét theo luật bằng chứng viết bằng mã nguồn; tầng 2 dùng AI kết hợp truy hồi luật và án lệ (RAG) để soạn phán quyết tạm. Kết quả tạm có 6 giờ kháng nghị; kháng nghị có căn cứ, bằng chứng mức Đỏ, AI không đủ chắc chắn hoặc báo sự cố đều được chuyển cho Admin phúc thẩm trong 48 giờ.

@spec docs/thesis/use-cases/thesis-short/UC16b-giai-quyet-tranh-chap-ket-qua.md

![Sơ đồ hoạt động UC16b – Giải quyết tranh chấp kết quả trận](docs/assets/Active-Diagram/Active-Diagram-AD-016b — UC16b Giải quyết tranh chấp kết quả trận.drawio.png)

### UC12 – Rút tiền và xử lý đối soát

Người chơi rút tiền từ ví cá nhân, chủ sân rút từ ví kinh doanh về tài khoản ngân hàng. Vì SePay không có API chi hộ, Admin chuyển khoản thủ công với nội dung là mã rút tiền; webhook tiền ra của SePay giúp hệ thống tự khớp giao dịch với yêu cầu. Giao dịch không khớp được đưa vào hàng chờ đối soát để Admin xử lý, nhờ vậy mọi khoản tiền đi qua tài khoản ngân hàng của nền tảng đều được giải trình. Đặc tả này gộp cả phần xử lý của Admin (UC30).

@spec docs/thesis/use-cases/thesis-short/UC12-rut-tien.md

![Sơ đồ hoạt động UC12 – Rút tiền và xử lý đối soát](docs/assets/Active-Diagram/Active-Diagram-AD-012 — UC12 Rút tiền và xử lý đối soát.drawio.png)

### UC23 – Đăng ký làm chủ sân

Người chơi muốn kinh doanh sân nộp hồ sơ chủ sân; Admin duyệt hoặc từ chối kèm lý do. Khi hồ sơ được duyệt, tài khoản được cộng thêm vai Chủ sân, vẫn giữ vai Người chơi, và được tạo một ví kinh doanh. Hai việc này do hai service khác nhau thực hiện khi nhận cùng một sự kiện, nên đều được viết để bỏ qua nếu sự kiện bị gửi lặp. Đặc tả này gộp phần duyệt hồ sơ của Admin (UC29).

@spec docs/thesis/use-cases/thesis-short/UC23-dang-ky-lam-chu-san.md

![Sơ đồ hoạt động UC23 – Đăng ký làm chủ sân](docs/assets/Active-Diagram/Active-Diagram-AD-023 — UC23 Đăng ký làm chủ sân (kèm UC29 Duyệt hồ sơ chủ sân).drawio.png)

### UC24 – Quản lý cơ sở và sân con

Chủ sân tạo và cấu hình cơ sở, sân con, giờ hoạt động, biểu giá và quy tắc đặt sân; khóa lịch theo ngày hoặc khung giờ; ngừng hoạt động theo ba chế độ và kích hoạt lại. Mọi thay đổi về lịch đều được kiểm tra để không làm một lượt đặt sân đã xác nhận rơi ra ngoài giờ mở cửa. Khi ngừng hoạt động, chủ sân được xem trước số lượt đặt sân bị ảnh hưởng và số tiền sẽ hoàn trước khi xác nhận.

@spec docs/thesis/use-cases/thesis-short/UC24-quan-ly-co-so-va-san-con.md

![Sơ đồ hoạt động UC24 – Quản lý cơ sở và sân con](docs/assets/Active-Diagram/Active-Diagram-AD-024 — UC24 Quản lý cơ sở và sân con.drawio.png)

## Các yêu cầu khác

### Đặc tả rút gọn các use case mức B

Các use case mức B có luồng xử lý đơn giản hơn nên được đặc tả gọn trong một bảng.

Table: Đặc tả rút gọn các use case mức B
Widths: 20,18,62
| Use case | Tác nhân | Luồng chính và quy tắc |
|---|---|---|
| UC06 Đăng nhập | Người chơi, Chủ sân, Admin | Đăng nhập bằng email và mật khẩu hoặc tài khoản Google; tài khoản chưa xác minh email không đăng nhập được. Hỗ trợ quên và đặt lại mật khẩu. Khi Admin khóa tài khoản, mọi phiên bị ngắt ngay. |
| UC07 Quản lý hồ sơ cá nhân | Người chơi, Chủ sân, Admin | Cập nhật tên hiển thị, ảnh đại diện, đổi mật khẩu, đăng xuất. Tài khoản nhiều vai trò chuyển ngữ cảnh qua menu ảnh đại diện. |
| UC08 Xem thông báo | Người chơi, Chủ sân, Admin | Nhận thông báo thời gian thực qua SSE theo vai trò, đánh dấu đã đọc, cài đặt loại thông báo muốn nhận. |
| UC17 Đánh giá sau trận | Người chơi | Trong 72 giờ sau trận, đánh giá trình độ cảm nhận và các nhãn hành vi của đối thủ; đánh giá bị gắn cờ được Admin duyệt. |
| UC18 Quản lý Player Passport | Người chơi | Khai trình độ một lần cho mỗi loại hình đơn hoặc đôi theo năm bậc; muốn sửa phải gửi ticket. Xem rating, độ tin cậy, uy tín và lịch sử trận. |
| UC19 Nhận thưởng | Người chơi | Người đạt giải có 7 ngày bổ sung thông tin nhận thưởng; quá hạn thì mất giải, không chuyển cho người xếp sau. |
| UC20 Đăng bài và bình luận | Người chơi | Đăng, sửa, xóa bài của mình, bình luận. Báo cáo vi phạm mỗi người một lần cho mỗi nội dung; hệ thống không tự gỡ bài. |
| UC21 Gửi ticket hỗ trợ | Người chơi | Gửi ticket gồm chủ đề, nội dung, tối đa 5 ảnh; trao đổi với Admin trong ticket. Ticket dùng cho cả yêu cầu sửa trình độ. |
| UC22 Chat với trợ lý AI | Người chơi, AI | Hỏi đáp dựa trên chính sách và dữ liệu của chính người hỏi; AI chỉ hướng dẫn, không tự hủy, hoàn hay khiếu nại; AI lỗi thì báo tạm bận. |
| UC25 Quản lý booking và lịch sân | Chủ sân | Xem lịch theo ngày, tuần hoặc danh sách; ghi và hủy booking tại quầy (không thu tiền qua nền tảng); đổi sân con cùng giờ cùng giá; hủy booking của khách với hoàn 100%. |
| UC26 Quản lý doanh thu và rút tiền | Chủ sân | Xem doanh thu theo kỳ, phần đang chờ 24 giờ và phần khả dụng; rút tiền từ ví kinh doanh không tính phí (luồng như UC12). |
| UC32 Kiểm duyệt nội dung và xử lý ticket | Admin | Xử lý báo cáo bằng ẩn tạm, gỡ hoặc bác báo cáo; khôi phục nội dung đã gỡ; phản hồi ticket, quyết định chỉnh trình độ; duyệt đánh giá bị gắn cờ. |
| UC33 Quản lý mùa giải và chương trình thưởng | Admin | Tạo mùa giải không chồng thời gian, đóng mùa; tạo và công bố chương trình thưởng (sau khi công bố không giảm tiền, không đổi tiêu chí); duyệt danh sách đạt giải; xác nhận đã chi thưởng kèm mã giao dịch và ảnh chứng từ. |

### Quy tắc nghiệp vụ

Bảng 3.16 tổng hợp các quy tắc có tham số cụ thể được hệ thống áp dụng. Các quy tắc này được kiểm tra ở phía máy chủ, giao diện chỉ hiển thị hoặc kiểm tra sớm để người dùng biết trước.

Table: Các quy tắc nghiệp vụ chính
Widths: 24,52,24
| Nhóm | Quy tắc | Use case |
|---|---|---|
| Đặt sân | Giữ chỗ 10 phút; mỗi người chơi chỉ có một lượt đặt sân đang chờ thanh toán; không đặt khung giờ đã qua. | UC09 |
| Đặt sân | Thời lượng theo quy tắc của sân con (bước, tối thiểu, tối đa); mặc định bước 30 phút, tối thiểu 60 phút. | UC09, UC24 |
| Tài chính | Phí nền tảng 10% giá trị booking; 90% vào ngăn chờ của ví kinh doanh. | UC09, UC11 |
| Hoàn tiền | Người chơi hủy: còn từ 24 giờ hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn; chủ sân, Admin hủy hoặc sân ngừng hoạt động: hoàn 100%. | UC10, UC24 |
| Doanh thu | Doanh thu chuyển sang khả dụng sau 24 giờ kể từ giờ kết thúc ca nếu không có tranh chấp; tranh chấp giao dịch chỉ được gửi trong 24 giờ này. | UC13, UC26 |
| Rút tiền | Tối thiểu 10.000 đồng; mỗi ví một yêu cầu đang xử lý; ví cá nhân miễn phí 1.000.000 đồng mỗi ngày, phần vượt phí 1%. | UC12 |
| Kèo đấu | Tạo kèo khi còn ít nhất 24 giờ; hạn chốt bằng thời điểm tạo cộng 6, 12, 18 hoặc 24 giờ (còn dưới 48 giờ, 48–72 giờ, 72–120 giờ, từ 120 giờ). | UC14 |
| Kèo đấu | Tiền giữ chờ kết quả bằng giá sân nhân hiệu (phần đội thua trừ phần đội thắng) chia 10; ví dụ đánh đơn tỷ lệ 7:3, giá sân 200.000 đồng thì mỗi bên nộp 140.000 đồng. | UC14, UC15 |
| Kết quả trận | Cửa sổ khai 12 giờ; cửa sổ phản hồi Xanh 2 giờ, Vàng 6 giờ, Đỏ 12 giờ (không tự chốt); nộp bằng chứng 2 giờ; kháng nghị 6 giờ, tối đa 2 ảnh mới. | UC16a, UC16b |
| Kết quả trận | AI chỉ đọc ảnh và đề xuất; phán quyết tạm chỉ công bố khi độ tin cậy từ 0,85; Admin phúc thẩm trong 48 giờ, quá hạn không tự chia tiền. | UC16a, UC16b |
| Xếp hạng | Trình độ năm bậc; rating Glicko-2 tách đơn, đôi; điểm bảng xếp hạng Elo hệ số 40, đặt lại mỗi mùa; lên bảng khi có ít nhất 5 trận xếp hạng trong mùa. | UC18, UC33 |
| Sân | Mỗi sân con có 1–5 ảnh; cơ sở hiển thị khi có sân con hoạt động có giờ mở và giá; không thu hẹp giờ khi còn booking hoặc giữ chỗ trong khoảng đó. | UC24 |

### Yêu cầu phi chức năng

Kết quả khảo sát ở mục 1.2.5 cho thấy rào cản lớn nhất khiến người dùng ngần ngại là niềm tin: 72% lo ngại về dữ liệu cá nhân, 68% lo ngại an toàn khi thanh toán, 56% không tin AI đọc đúng kết quả và 52% lo hoàn tiền chậm hoặc sai. Vì vậy các yêu cầu phi chức năng của hệ thống tập trung nhiều vào bảo mật và tính toàn vẹn của giao dịch. Bảng 3.17 trình bày các yêu cầu này theo nhóm.

Table: Yêu cầu phi chức năng
Widths: 22,78
| Nhóm yêu cầu | Nội dung |
|---|---|
| Bảo mật | Mật khẩu được băm; xác thực bằng JWT, refresh token lưu ở Redis để thu hồi; tài khoản bị khóa bị ngắt phiên ngay ở mọi service; webhook SePay phải có chữ ký HMAC-SHA256 hợp lệ; ảnh bằng chứng kết quả trận lưu ở kho riêng tư, chỉ người trong cuộc và Admin xem được qua URL ký có thời hạn. |
| Toàn vẹn tài chính | Sổ cái chỉ ghi thêm; số dư không âm; mỗi khoản chỉ bị trừ hoặc hoàn một lần nhờ chỉ mục duy nhất và xử lý idempotent; mọi thao tác của Admin lên tiền bắt buộc có lý do và được ghi kiểm toán. |
| Xử lý đồng thời | Ràng buộc loại trừ của cơ sở dữ liệu chặn hai lượt giữ chỗ chồng giờ; khóa hàng và khóa tư vấn tuần tự hóa các thao tác trên cùng ví, sân, kèo, booking. |
| Sẵn sàng | AI lỗi hoặc hết hạn mức thì các chức năng khác vẫn chạy (gõ tay kết quả, chuyển Admin, giải thích dựng sẵn); Redis lỗi khi kiểm tra khóa tài khoản thì cho qua có ghi log thay vì làm sập hệ thống. |
| Khả năng mở rộng | Mỗi service triển khai và mở rộng độc lập; thêm nhà cung cấp AI chỉ cần cấu hình chuỗi mô hình qua biến môi trường. |
| Khả dụng | Giao diện tiếng Việt, hiển thị tốt trên máy tính và điện thoại; mọi lỗi nghiệp vụ trả về mã lỗi và thông báo dễ hiểu. |
| Minh bạch | Người dùng xem được lịch sử giao dịch của ví; chủ sân thấy doanh thu chờ, khả dụng và phí; người chơi thấy mức hoàn dự kiến trước khi hủy. |
