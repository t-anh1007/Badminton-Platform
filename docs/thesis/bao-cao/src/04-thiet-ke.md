# THIẾT KẾ HỆ THỐNG

Chương này trình bày thiết kế của hệ thống ở bốn góc độ: kiến trúc tổng thể và cách chia service, luồng xử lý giữa các thành phần trong từng use case chính, thiết kế cơ sở dữ liệu và thiết kế API cùng cấu trúc màn hình.

## Kiến trúc tổng thể

### Sơ đồ kiến trúc

Hệ thống được tổ chức theo kiến trúc microservices trong một monorepo. Phía người dùng là Web App viết bằng React, triển khai trên Vercel. Mọi yêu cầu từ Web App đi qua API Gateway, rồi được chuyển tới một trong năm service phía sau, triển khai trên Railway. Mỗi service có schema riêng trong cùng một máy chủ PostgreSQL, dùng chung RabbitMQ để trao đổi sự kiện và Redis để lưu refresh token và danh sách tài khoản bị khóa. Các thư viện dùng chung (kiểu dữ liệu, event bus, lưu trữ đối tượng, AI) được tách thành gói riêng trong thư mục `packages`.

![Sơ đồ kiến trúc tổng thể của hệ thống](docs/assets/Kien-truc-tong-the.png)

Có ba điểm cần lưu ý trong kiến trúc. Thứ nhất, Web App kết nối WebSocket trực tiếp tới matchmaking-service cho chức năng ghép kèo nhanh, còn thông báo và cập nhật tài chính dùng SSE đi qua gateway. Thứ hai, ảnh được trình duyệt tải thẳng lên Cloudflare R2 bằng URL được ký sẵn, máy chủ chỉ lưu khóa đối tượng (object key). Thứ ba, webhook của SePay cũng đi vào qua gateway như mọi yêu cầu khác, tới đường dẫn `/api/finance/webhooks/sepay`.

Bên ngoài ranh giới Railway là các hệ thống mà nền tảng phụ thuộc. Web App gọi trực tiếp Nominatim của OpenStreetMap để đổi tọa độ thành địa chỉ khi chủ sân chọn vị trí cơ sở. account-service gửi email xác minh và đặt lại mật khẩu qua Gmail hoặc SMTP. matchmaking-service và community-service gọi chuỗi mô hình AI (Gemini, Groq và các nhà cung cấp dự phòng) cho các nhiệm vụ đọc ảnh, phán quyết tạm, gợi ý kèo và trợ lý chăm sóc khách hàng. Các service giao tiếp với nhau theo hai cách được trình bày ở mục 4.1.3: lời gọi REST nội bộ khi cần câu trả lời ngay, và sự kiện qua RabbitMQ cho các thay đổi trạng thái.

### Phân rã service

Việc chia service bám theo miền nghiệp vụ. Mỗi service sở hữu dữ liệu và quy tắc của miền mình, các service khác chỉ tương tác qua API hoặc sự kiện.

Table: Trách nhiệm và dữ liệu của từng service
Widths: 22,48,30
| Service | Trách nhiệm | Dữ liệu chính (schema) |
|---|---|---|
| api-gateway | Điểm vào duy nhất, định tuyến theo tiền tố `/api/*`, cấu hình CORS | Không có dữ liệu |
| account-service | Đăng ký, đăng nhập (mật khẩu, Google), xác minh email, hồ sơ, vai trò, khóa tài khoản, thông báo và SSE | account: User, PlayerProfile, Notification |
| venue-booking-service | Hồ sơ chủ sân, cơ sở, sân con, giờ mở, biểu giá, quy tắc đặt, khóa lịch, giữ chỗ, booking, ngừng hoạt động | venue_booking: Provider, Venue, Court, Hold, Booking, OperationalShutdown |
| finance-service | Ví, sổ cái, thanh toán, webhook SePay, hoàn tiền, doanh thu, rút tiền, đối soát, tranh chấp giao dịch, quỹ kèo, chi thưởng | finance: Wallet, LedgerEntry, PaymentIntent, SepayEvent, WithdrawalRequest, Dispute, MatchFunding |
| matchmaking-service | Kèo đấu, tham gia, mời đồng đội, kết quả trận (OCR, tranh chấp, RAG), Player Passport, rating, mùa giải, chương trình thưởng, ghép kèo nhanh qua Socket.IO | matchmaking: Match, Join, MatchResultCase, ResultClaim, AiRuling, Passport, Season, RewardProgram |
| community-service | Bài viết, bình luận, báo cáo vi phạm, ticket hỗ trợ, trợ lý AI chăm sóc khách hàng | community: Post, Comment, Report, Ticket |

### Giao tiếp giữa các service

Các service giao tiếp theo hai cách. Lời gọi REST nội bộ chỉ dùng khi cần câu trả lời ngay trong cùng yêu cầu, chẳng hạn finance-service hỏi venue-booking-service về trạng thái thanh toán của booking, matchmaking-service hỏi ngữ cảnh booking khi tạo kèo, hay venue-booking-service hỏi finance-service số tiền hoàn dự kiến khi chủ sân xem trước việc ngừng hoạt động. Mọi thay đổi trạng thái còn lại được lan truyền bằng sự kiện qua RabbitMQ theo mẫu transactional outbox.

Table: Các sự kiện nghiệp vụ chính giữa các service
Widths: 34,15,19,32
Size: 20
| Sự kiện | Phát bởi | Nhận bởi | Ý nghĩa |
|---|---|---|---|
| UserRegistered | account | finance | Tạo ví cá nhân cho người dùng mới |
| ProviderApproved | venue-booking | finance, account | Tạo ví kinh doanh; cộng vai Chủ sân |
| AccountLocked | account | venue-booking, community | Tạm ngưng hồ sơ chủ sân, chặn thao tác của tài khoản bị khóa |
| PaymentCompleted | finance | venue-booking, matchmaking | Xác nhận booking hoặc lượt tham gia kèo |
| PaymentTooLate | venue-booking | finance | Tiền về khi đã hết hạn giữ chỗ, ghi có vào ví |
| BookingConfirmed | venue-booking | finance, matchmaking | Ghi doanh thu 90/10; cập nhật kèo liên quan |
| BookingCancelled | venue-booking | finance | Hoàn tiền theo mức đã tính |
| BookingCompleted | venue-booking | matchmaking | Ca chơi kết thúc, phục vụ mở hồ sơ kết quả |
| MatchCreated, JoinApproved | matchmaking | finance | Dựng quỹ kèo; mở khoản ký quỹ chờ thanh toán |
| MatchSettlementRequested | finance | finance | Kích hoạt việc chốt quỹ kèo tại hạn chốt, xử lý bất đồng bộ |
| MatchBookingResolved | venue-booking | finance, matchmaking | Booking của kèo được xác nhận hoặc hủy sau khi chốt quỹ |
| MatchResultFinalized | matchmaking | finance | Chia tiền tạm giữ theo kết quả cuối |
| RewardAwardsFinalized | matchmaking | finance | Tạo khoản chi thưởng cho người đạt giải |
| ShutdownBookingCancellationRequested | venue-booking | matchmaking | Hủy kèo gắn với booking bị ảnh hưởng khi sân ngừng hoạt động |
| RatingCorrectionApproved | community | matchmaking | Áp dụng chỉnh trình độ sau khi ticket được duyệt |
| UserNotificationRequested | mọi service | account | Lưu thông báo và đẩy tới người dùng qua SSE |

## Thiết kế luồng xử lý các use case chính

Phần này trình bày sơ đồ tuần tự cho từng use case mức A đã đặc tả ở mục 3.5. Các sơ đồ ở mức kỹ thuật, thể hiện đường đi của yêu cầu từ trang giao diện qua API Gateway tới các service, cơ sở dữ liệu, RabbitMQ và các dịch vụ bên ngoài, kèm đường dẫn API và mã lỗi thật. Mỗi sơ đồ gồm một dải luồng chính và các dải luồng thay thế quan trọng, được đánh số theo bước của bảng đặc tả để người đọc đối chiếu được giữa hai chương. Các khung `alt` thể hiện rẽ nhánh theo điều kiện, khung `loop` thể hiện thao tác lặp, mũi tên nét đứt là phản hồi.

### UC09 – Đặt sân

Khi người chơi xác nhận, Web App lần lượt gọi kiểm tra trùng lịch (matchmaking-service), tạo giữ chỗ và tạo lượt đặt sân (venue-booking-service). Bước tạo giữ chỗ chạy trong một giao dịch có khóa theo người chơi và theo lịch sân; ràng buộc loại trừ của PostgreSQL bảo đảm chỉ một người giữ được khung giờ. Sau khi thanh toán, sự kiện PaymentCompleted đi qua RabbitMQ tới venue-booking-service để xác nhận lượt đặt sân, rồi sự kiện BookingConfirmed được phát để finance-service ghi doanh thu.

![Sơ đồ tuần tự UC09 – Đặt sân](docs/assets/Sequence-Diagram/Sequence-diagram-UC09-dat-san.drawio.png){"maxHcm":22.5}

### UC11 – Thanh toán

Với phương thức ví, finance-service hỏi venue-booking-service trạng thái lượt đặt sân, khóa ví bằng `SELECT ... FOR UPDATE`, ghi bút toán và outbox trong cùng một giao dịch. Với VietQR, finance-service tạo PaymentIntent có mã nội dung riêng; khi SePay gửi webhook, dịch vụ kiểm tra chữ ký, khớp mã, kiểm tra hạn và quyết định ghi nhận thanh toán, ghi có phần dư, hay ghi có toàn bộ vào ví nếu tiền về muộn.

![Sơ đồ tuần tự UC11 – Thanh toán](docs/assets/Sequence-Diagram/Sequence-diagram-[UC11 - Thanh toán].drawio.png){"maxHcm":22.5}

### UC10 – Hủy lượt đặt sân và hoàn tiền

Việc hủy được xử lý ở venue-booking-service, nơi sở hữu lượt đặt sân: dịch vụ tính mức hoàn theo chính sách đã chụp, chuyển trạng thái và ghi outbox BookingCancelled trong một giao dịch. finance-service nhận sự kiện, đối chiếu bút toán thanh toán và doanh thu gốc, rồi ghi ba bút toán hoàn. Nếu bút toán gốc không khớp hoặc việc đảo làm số dư âm, giao dịch bị hủy và sự kiện được xử lý lại sau, nên tiền không bao giờ bị hoàn hai lần hay hoàn thiếu.

![Sơ đồ tuần tự UC10 – Hủy lượt đặt sân và hoàn tiền](docs/assets/Sequence-Diagram/Sequence-diagram-[UC10 - Hủy lượt đặt sân và hoàn tiền].drawio.png){"maxHcm":22.5}

### UC13 – Gửi và xử lý tranh chấp giao dịch

Người chơi tải ảnh bằng chứng lên R2 qua URL ký sẵn, rồi gửi tranh chấp. finance-service khóa theo lượt đặt sân, cùng khóa với tác vụ chuyển doanh thu, nên hai thao tác không thể chạy chồng lên nhau. Từ lúc tranh chấp được tạo, doanh thu của lượt đặt sân đó bị giữ lại ở ngăn chờ. Ở phần sau của sơ đồ, Admin xem bằng chứng, chọn quyết định và nhập lý do; finance-service kiểm tra số tiền hoàn, ghi các bút toán hoàn nếu có, chuyển phần doanh thu còn lại sang khả dụng cho chủ sân và ghi nhật ký kiểm toán trong cùng một giao dịch.

![Sơ đồ tuần tự UC13 – Gửi và xử lý tranh chấp giao dịch](docs/assets/Sequence-Diagram/Sequence-diagram-[UC13 - Gửi và xử lý tranh chấp giao dịch].drawio.png){"maxHcm":22.5}

### UC14 – Tạo và quản lý kèo

Khi chủ kèo tạo kèo từ khung giờ đang giữ chỗ, matchmaking-service gọi venue-booking-service để tạo lượt đặt sân từ giữ chỗ và lấy ngữ cảnh (giờ, giá, tỉnh thành), sau đó tính hạn chốt và phân bổ tiền. Khi phần đóng góp của chủ kèo được thanh toán, matchmaking-service gọi venue-booking-service để kéo dài giữ chỗ tới hạn chốt và mở kèo. Các dải sau của sơ đồ thể hiện việc mời đồng đội và hủy kèo trước hạn chốt, trong đó finance-service hoàn toàn bộ tiền đã nộp vào ví của người tham gia.

![Sơ đồ tuần tự UC14 – Tạo và quản lý kèo](docs/assets/Sequence-Diagram/Sequence-diagram-[UC14 - Tạo và quản lý kèo].drawio.png){"maxHcm":22.5}

### UC15 – Tham gia / rút khỏi kèo

Lượt tham gia được tạo trong một giao dịch có khóa tư vấn theo mã kèo, nên khi nhiều người cùng tranh chỗ cuối, người giữ trước thắng. matchmaking-service phát sự kiện JoinApproved để finance-service mở khoản ký quỹ; sau khi ký quỹ được thanh toán, lượt tham gia được xác nhận. Ở nhánh gợi ý, matchmaking-service tự tính điểm phù hợp và chỉ gọi AI để viết lời giải thích. Nhánh rút khỏi kèo kiểm tra hạn chốt trước khi mở lại chỗ và hoàn ký quỹ.

![Sơ đồ tuần tự UC15 – Tham gia / rút khỏi kèo](docs/assets/Sequence-Diagram/Sequence-diagram-[UC15 - Tham gia _ rút khỏi kèo].drawio.png){"maxHcm":22.5}

### UC16a – Khai kết quả trận bằng ảnh và tự chốt

Ảnh được tải lên kho riêng tư của R2, sau đó matchmaking-service đọc ảnh gốc, gửi tối đa ba ảnh song song tới chuỗi mô hình đọc ảnh và lưu lại mọi lần gọi AI để phục vụ đo đạc. Bản khai được ghi bất biến; khi đội kia đồng ý đúng phiên bản bản khai, hệ thống chốt kết quả trong một giao dịch và phát MatchResultFinalized để finance-service chia tiền tạm giữ. Nhánh hết hạn phản hồi do bộ hẹn giờ xử lý, dùng lại đúng hàm chốt kết quả của nhánh đồng ý.

![Sơ đồ tuần tự UC16a – Khai kết quả trận bằng ảnh và tự chốt](docs/assets/Sequence-Diagram/Sequence-diagram-[UC16a - Khai kết quả trận bằng ảnh và tự chốt].drawio.png){"maxHcm":22.5}

### UC16b – Giải quyết tranh chấp kết quả trận

Khi đội kia phản đối, hồ sơ chuyển sang cửa sổ nộp bằng chứng. Ở tầng 2, một tác vụ nền lấy các hồ sơ chờ phán quyết, truy hồi luật và án lệ trong kho tri thức bằng tìm kiếm lai, gọi mô hình soạn phán quyết, kiểm tra khuôn và trích dẫn. Hồ sơ được cập nhật trong giao dịch có kiểm tra phiên bản, nên nếu hai tác vụ cùng chạy thì chỉ một phán quyết được lưu. Phần cuối sơ đồ thể hiện kháng nghị và phúc thẩm: Admin xem trước tác động của quyết định lên tiền và rating rồi mới xác nhận.

![Sơ đồ tuần tự UC16b – Giải quyết tranh chấp kết quả trận](docs/assets/Sequence-Diagram/Sequence-diagram-[UC16b - Giải quyết tranh chấp kết quả trận].drawio.png){"maxHcm":22.5}

### UC12 – Rút tiền và xử lý đối soát

Khi người dùng gửi yêu cầu, finance-service khóa ví, kiểm tra điều kiện, sinh mã rút tiền và chuyển số tiền sang tạm giữ trong một giao dịch. Khi Admin chuyển khoản, SePay gửi webhook tiền ra; finance-service trích mã rút từ nội dung, kiểm tra số tiền và tự chuyển yêu cầu sang Đã chi nếu khớp đúng phần còn lại. Đây là lần duy nhất tiền thật rời khỏi hệ thống được ghi vào sổ cái. Giao dịch không khớp được đưa vào hàng chờ đối soát để Admin gán thủ công.

![Sơ đồ tuần tự UC12 – Rút tiền và xử lý đối soát](docs/assets/Sequence-Diagram/Sequence-diagram-[UC12 - Rút tiền và xử lý đối soát].drawio.png){"maxHcm":22.5}

### UC23 – Đăng ký làm chủ sân

Người chơi nộp hồ sơ qua venue-booking-service, nơi lưu hồ sơ chủ sân. Khi Admin duyệt, venue-booking-service ghi trạng thái và sự kiện ProviderApproved trong cùng giao dịch. Hai service nhận sự kiện xử lý độc lập: finance-service tạo ví kinh doanh, account-service cộng vai Chủ sân. Cả hai đều bỏ qua nếu sự kiện bị gửi lặp, nên vai trò và ví không bị tạo trùng. Phiên đăng nhập của người chơi được làm mới để mang vai trò mới.

![Sơ đồ tuần tự UC23 – Đăng ký làm chủ sân](docs/assets/Sequence-Diagram/Sequence-diagram-[UC23 - Đăng ký làm chủ sân].drawio.png){"maxHcm":22.5}

### UC24 – Quản lý cơ sở và sân con

Web App tải ảnh từng sân con lên R2, sau đó gọi lần lượt các API tạo cơ sở, tạo sân con, lưu giờ hoạt động, biểu giá và quy tắc đặt. Mỗi API kiểm tra quyền sở hữu và quy tắc riêng; biểu giá bị từ chối nếu chồng khung hoặc để hở giờ mở. Dải thứ hai thể hiện việc chỉnh giờ hoạt động, bị chặn khi còn lượt đặt sân đã xác nhận nằm ngoài giờ mới. Dải cuối thể hiện việc ngừng hoạt động theo hai bước xem trước và xác nhận, có mã xem trước để phát hiện lịch đặt thay đổi giữa hai bước; sau đó bộ hẹn giờ hủy dần các lượt đặt sân bị ảnh hưởng, finance-service hoàn 100% cho người chơi.

![Sơ đồ tuần tự UC24 – Quản lý cơ sở và sân con](docs/assets/Sequence-Diagram/Sequence-diagram-[UC24 - Quản lý cơ sở và sân con].drawio.png){"maxHcm":22.5}

## Thiết kế cơ sở dữ liệu

### Mô hình thực thể – quan hệ tổng thể

Toàn bộ hệ thống có 82 model Prisma trong năm schema. Sơ đồ ở Hình 4.13 chỉ giữ các thực thể nghiệp vụ cốt lõi; các bảng kỹ thuật như outbox, sự kiện đã xử lý, nhật ký kiểm toán, nhật ký gọi AI hay bảng thống kê được lược bỏ. Quan hệ nét liền là khóa ngoại trong cùng schema. Quan hệ nét đứt là tham chiếu logic giữa các service; do mỗi service sở hữu một schema riêng nên không có khóa ngoại xuyên schema, việc đồng bộ dựa trên sự kiện.

![Mô hình thực thể – quan hệ tổng thể của hệ thống](docs/assets/ERD.png){"maxHcm":20}

### Từ điển dữ liệu các bảng chính

Các bảng dưới đây mô tả những cột quan trọng của các thực thể cốt lõi. Tất cả khóa chính có kiểu UUID; số tiền được lưu bằng kiểu số nguyên lớn (BigInt) theo đơn vị đồng để tránh sai số làm tròn.

Table: Bảng User (schema account)
Widths: 22,18,20,40
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| id | UUID | Khóa chính | Mã người dùng |
| email | String | Duy nhất | Email đăng nhập |
| passwordHash | String | Có thể rỗng | Mật khẩu đã băm (rỗng nếu chỉ dùng Google) |
| googleSub | String | Duy nhất, có thể rỗng | Định danh tài khoản Google |
| roles | UserRole[] | | Tập vai trò: player, provider, admin |
| verified | Boolean | | Đã xác minh email |
| status | UserStatus | | Trạng thái hoạt động hoặc bị khóa |

Table: Bảng Venue và Court (schema venue_booking)
Widths: 22,18,20,40
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| Venue.id | UUID | Khóa chính | Mã cơ sở |
| Venue.providerId | UUID | Khóa ngoại Provider | Chủ sở hữu |
| Venue.name, address | String | Bắt buộc | Tên, địa chỉ cơ sở |
| Venue.lat, lng | Float | Bắt buộc | Tọa độ hiển thị trên bản đồ |
| Venue.provinceCode | String | | Tỉnh thành (bắt buộc với kèo xếp hạng) |
| Court.id | UUID | Khóa chính | Mã sân con |
| Court.venueId | UUID | Khóa ngoại Venue | Cơ sở chứa sân |
| Court.active | Boolean | | Sân đang hoạt động |
| Court.images | JSON | 1–5 ảnh | Danh sách khóa đối tượng ảnh |

Table: Bảng Hold và Booking (schema venue_booking)
Widths: 24,18,22,36
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| Hold.courtId, startAt, endAt | UUID, DateTime | Ràng buộc loại trừ | Không cho hai lượt giữ chỗ chồng giờ trên một sân |
| Hold.expiresAt | DateTime | | Hết hạn giữ chỗ (10 phút hoặc tới hạn chốt kèo) |
| Hold.purpose | Enum | checkout, match | Giữ chỗ đặt sân hay giữ chỗ cho kèo |
| Booking.holdId | UUID | Duy nhất | Lượt giữ chỗ gốc |
| Booking.status | Enum | held, confirmed, completed, cancelled | Trạng thái booking |
| Booking.source | Enum | marketplace, internal | Đặt trực tuyến hay tại quầy |
| Booking.priceSnapshot | BigInt | | Giá tại thời điểm đặt |
| Booking.policySnapshot | JSON | | Chính sách hủy tại thời điểm đặt |
| Booking.cancellationReason | Enum | self, provider_fault, platform_admin | Lý do hủy |

Table: Bảng Wallet và LedgerEntry (schema finance)
Widths: 24,16,22,38
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| Wallet.userId | UUID | Rỗng với ví nền tảng | Chủ ví |
| Wallet.walletType | Enum | personal, business, platform | Loại ví |
| Wallet.available | BigInt | Không âm | Số dư khả dụng |
| Wallet.pending | BigInt | Không âm | Doanh thu chờ 24 giờ (ví kinh doanh) |
| Wallet.reserved | BigInt | Không âm | Tiền tạm giữ (rút tiền, quỹ kèo) |
| LedgerEntry.walletId | UUID | Khóa ngoại Wallet | Ví được ghi |
| LedgerEntry.amount | BigInt | | Số tiền, dương là ghi có, âm là ghi nợ |
| LedgerEntry.type | Enum | payment, refund, topup, payout, commission... | Loại bút toán |
| LedgerEntry.refType, refId | String | | Đối tượng nghiệp vụ liên quan |
| LedgerEntry.before, after | BigInt | | Số dư trước và sau bút toán |

Table: Bảng PaymentIntent, SepayEvent và WithdrawalRequest (schema finance)
Widths: 26,16,22,36
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| PaymentIntent.refType, refId | Enum, UUID | | Khoản được thanh toán (booking, topup, matchFee) |
| PaymentIntent.matchCode | String | Duy nhất | Mã nội dung chuyển khoản |
| PaymentIntent.status | Enum | pending, completed, failed | Trạng thái |
| SepayEvent.direction | Enum | in, out | Tiền vào hay tiền ra |
| SepayEvent.externalRef | String | Duy nhất | Mã giao dịch của SePay, dùng để bỏ qua webhook trùng |
| SepayEvent.status | Enum | | Khớp tự động, khớp tay, chưa khớp, ngoài phạm vi |
| WithdrawalRequest.amount, fee, paidAmount | BigInt | | Số tiền yêu cầu, phí, số đã chi |
| WithdrawalRequest.transferCode | String | Duy nhất | Mã rút dạng WD dùng làm nội dung chuyển khoản |
| WithdrawalRequest.status | Enum | | Chờ chi, đã chi một phần, đã chi, đã từ chối |

Table: Bảng Match, Join và MatchResultCase (schema matchmaking)
Widths: 26,16,22,36
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| Match.bookingId | UUID | Duy nhất | Booking làm nguồn của kèo |
| Match.mode, discipline | Enum | | Giao lưu hay xếp hạng; đơn hay đôi |
| Match.ratio, format | Enum | 5:5, 6:4, 7:3; BO3, BO5 | Tỷ lệ chia tiền sân, thể thức |
| Match.feePerSlot | BigInt | | Tiền mỗi chỗ |
| Match.cutoffAt | DateTime | | Hạn chốt kèo |
| Join.matchId, participantUserId | UUID | | Lượt tham gia của người chơi |
| Join.teamSide, status | Enum | A, B | Đội và trạng thái |
| MatchResultCase.matchId | UUID | Duy nhất | Mỗi kèo một hồ sơ kết quả |
| MatchResultCase.status, outcome | Enum | | Trạng thái hồ sơ, kết quả cuối |
| MatchResultCase.version | Int | | Phiên bản để chống ghi đè đồng thời |

Table: Bảng ResultEvidence, AiRuling và Passport (schema matchmaking)
Widths: 26,16,22,36
| Cột | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| ResultEvidence.objectKey | String | Duy nhất | Ảnh ở kho riêng tư |
| ResultEvidence.capturedAt, dhash | DateTime, String | | Giờ chụp, vân tay ảnh để phát hiện ảnh trùng |
| ResultEvidence.level | Enum | Xanh, Vàng, Đỏ | Mức tin cậy của ảnh |
| AiRuling.outcome, reasons, citations | Enum, JSON | | Kết quả đề xuất, lý do, trích dẫn |
| AiRuling.confidence | Float | | Độ tin cậy, công bố khi từ 0,85 |
| AiRuling.provider, model, latencyMs | String, Int | | Nhà cung cấp, mô hình, độ trễ (phục vụ đo đạc) |
| Passport.userId, discipline | UUID, Enum | Khóa chính kép | Hồ sơ theo người chơi và loại hình |
| Passport.declaredTier | Enum | Năm bậc | Trình độ tự khai |
| Passport.ratingMu, ratingRd, ratingSigma | Float | | Ba đại lượng của Glicko-2 |

## Thiết kế API và cấu trúc màn hình

### Thiết kế API

Mỗi service cung cấp API REST trả dữ liệu dạng JSON. Lỗi nghiệp vụ được trả về với mã HTTP phù hợp và một mã lỗi dạng chữ (ví dụ `SLOT_ON_HOLD`); giao diện rẽ nhánh theo mã lỗi chứ không theo câu chữ thông báo. Bảng 4.10 tóm tắt các nhóm API chính.

Table: Các nhóm API chính theo service
Widths: 22,30,48
| Service (tiền tố) | Nhóm | Ví dụ endpoint |
|---|---|---|
| account (`/api/account`) | Xác thực | POST /auth/register, /auth/login, /auth/google, /auth/refresh, /auth/password/forgot |
| | Hồ sơ, thông báo | GET, PATCH /profile/me; GET /notifications, /notifications/stream |
| | Quản trị | GET /admin/users; POST /admin/users/:id/lock, /unlock |
| venue (`/api/venue`) | Tìm sân, đặt sân | GET /search; GET /courts/:id/availability; POST /holds, /bookings; POST /players/me/bookings/:id/cancel |
| | Chủ sân | POST /providers; POST /venues, /venues/:id/courts; PUT /courts/:id/operating-hours; POST /courts/:id/pricing |
| | Ngừng hoạt động | POST /operational-shutdowns/:scope/:id/preview, /confirm, /reactivate |
| finance (`/api/finance`) | Thanh toán | POST /bookings/:id/pay/balance, /pay/sepay; POST /wallet/topup-intents; POST /webhooks/sepay |
| | Ví, rút tiền | GET /wallets/me; POST /players/me/withdrawals, /providers/me/withdrawals |
| | Quản trị | GET /admin/reconciliation; POST /admin/withdrawals/:id/manual-payout; POST /admin/disputes/:id/resolve |
| matchmaking (`/api/matchmaking`) | Kèo đấu | POST /matches; GET /matches, /matches/suggestions/ai; POST /matches/:id/joins |
| | Kết quả trận | POST /matches/:id/result-uploads, /result-claims, /result-responses/confirm, /result-appeals |
| | Passport, mùa giải | GET /passports/me; GET /competition/leaderboards; POST /competition/admin/seasons |
| community (`/api/community`) | Cộng đồng, hỗ trợ | GET, POST /posts; POST /reports; POST /tickets; POST /assistant/chat |

### Cấu trúc màn hình

Web App được tổ chức thành ba khu vực theo vai trò. Khu vực công khai và người chơi dùng chung thanh điều hướng chính; khu vực chủ sân (`/manage`) và quản trị (`/admin`) có thanh bên riêng và được bảo vệ theo vai trò đang dùng.

Table: Cấu trúc màn hình theo vai trò
Widths: 20,32,48
| Khu vực | Đường dẫn | Màn hình |
|---|---|---|
| Công khai | /, /venues, /venues/:id | Trang chủ, tìm sân (danh sách và bản đồ), chi tiết sân |
| | /matches, /leaderboard, /rewards, /community | Tìm kèo, bảng xếp hạng, chương trình thưởng, cộng đồng |
| Người chơi | /booking, /booking/confirmation | Chọn khung giờ, thanh toán, xác nhận đặt sân |
| | /matches/:id, /passport, /profile, /notifications | Chi tiết kèo và kết quả trận, hồ sơ thi đấu, hồ sơ cá nhân, thông báo |
| | /provider-onboarding, /support | Đăng ký làm chủ sân, hỗ trợ |
| Chủ sân | /manage, /manage/venues, /manage/venues/:id | Tài chính, danh sách cơ sở, chi tiết cơ sở và sân con |
| | /manage/bookings, /manage/match-results | Lịch và danh sách booking, hồ sơ kèo |
| Admin | /admin, /admin/accounts, /admin/providers | Tài chính (tổng quan, dòng tiền, rút tiền, đối soát), tài khoản, duyệt chủ sân |
| | /admin/bookings, /admin/disputes, /admin/match-results | Booking, tranh chấp đặt sân, tranh chấp kèo |
| | /admin/moderation, /admin/evaluations, /admin/tickets | Kiểm duyệt, đánh giá, hỗ trợ |
| | /admin/seasons, /admin/reward-programs, /admin/reward-payouts | Mùa giải, chương trình thưởng, chi thưởng |
