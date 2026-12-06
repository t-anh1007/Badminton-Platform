# HIỆN THỰC VÀ TRIỂN KHAI

Chương này trình bày cách nhóm hiện thực thiết kế ở Chương 4 và các giải pháp ở Chương 5: công nghệ và cách tổ chức mã nguồn, cách triển khai hệ thống ở môi trường phát triển và môi trường vận hành, và giao diện chính của từng vai trò người dùng.

## Môi trường và công cụ phát triển

### Công nghệ và phiên bản

Toàn bộ hệ thống được viết bằng TypeScript ở chế độ kiểm tra kiểu nghiêm ngặt, chạy trên Node.js từ phiên bản 20 trở lên. Việc dùng một ngôn ngữ cho cả giao diện và máy chủ giúp hai thành viên dễ hỗ trợ nhau, đồng thời cho phép chia sẻ kiểu dữ liệu giữa các phần qua gói `shared`. Bảng 6.1 liệt kê các công nghệ chính và phiên bản được khai báo trong mã nguồn.

Table: Công nghệ và phiên bản sử dụng
Widths: 22,30,16,32
| Phần | Công nghệ | Phiên bản | Vai trò |
|---|---|---|---|
| Giao diện | React | 19.2 | Thư viện xây dựng giao diện |
| | Vite | 8.2 | Công cụ build và máy chủ phát triển |
| | Tailwind CSS | 4.3 | Định dạng giao diện |
| | React Router | 7.18 | Điều hướng trang |
| | Leaflet, React Leaflet | 1.9, 5.0 | Bản đồ sân trên nền OpenStreetMap |
| | Socket.IO Client | 4.8 | Kết nối ghép kèo nhanh |
| Máy chủ | Express | 4.21 | Khung ứng dụng web cho từng service |
| | Prisma | 5.22 | ORM và công cụ migration |
| | Zod | 3.25 | Kiểm tra dữ liệu đầu vào |
| | jsonwebtoken | 9.0 | Phát hành và kiểm tra JWT |
| | Socket.IO | 4.8 | WebSocket cho ghép kèo nhanh |
| | sharp, exifr | 0.35, 7.1 | Xử lý ảnh, đọc EXIF ảnh kết quả trận |
| Gói dùng chung | amqplib, ioredis | 2.0, 6.0 | Kết nối RabbitMQ và Redis |
| | AWS SDK cho S3 | 3.971 | Làm việc với Cloudflare R2 |
| | LangChain Google GenAI | 2.2 | Gọi mô hình Gemini |
| Hạ tầng | PostgreSQL, RabbitMQ, Redis | 16, 3.13, 7 | Phiên bản dùng ở môi trường cục bộ (Docker) |
| Kiểm thử | Vitest, Testing Library, Supertest | 4.1, –, 7.2 | Kiểm thử đơn vị, giao diện và API |
| | Playwright | 1.62 | Kiểm thử đầu cuối (E2E) |

### Tổ chức mã nguồn

Mã nguồn được đặt trong một monorepo quản lý bằng npm workspaces. Các gói được build theo thứ tự `packages`, rồi `services`, cuối cùng là `apps`, vì service dùng gói chung còn giao diện dùng kiểu dữ liệu từ gói chung. Mỗi service có cấu trúc giống nhau: thư mục `routes` chứa các route HTTP, `domain` chứa quy tắc nghiệp vụ, `lib` chứa các thành phần hạ tầng như kết nối cơ sở dữ liệu, outbox và bộ tiêu thụ sự kiện, còn `prisma` chứa schema và các migration.

Table: Cấu trúc thư mục chính của monorepo
Widths: 30,70
| Thư mục | Nội dung |
|---|---|
| apps/web | Ứng dụng web React cho cả ba vai trò người chơi, chủ sân và Admin |
| services/api-gateway | Cổng vào, định tuyến `/api/account`, `/api/venue`, `/api/finance`, `/api/matchmaking`, `/api/community` |
| services/account-service | Tài khoản, xác thực, hồ sơ, thông báo |
| services/venue-booking-service | Chủ sân, cơ sở, sân con, lịch và booking |
| services/finance-service | Ví, sổ cái, thanh toán, hoàn tiền, rút tiền, đối soát |
| services/matchmaking-service | Kèo đấu, kết quả trận, Player Passport, mùa giải, ghép kèo nhanh |
| services/community-service | Bài viết, báo cáo vi phạm, ticket, trợ lý chăm sóc khách hàng |
| packages/shared | Kiểu dữ liệu và hằng số dùng chung |
| packages/eventbus | Kết nối RabbitMQ, relay outbox, danh sách tài khoản bị khóa trên Redis |
| packages/object-storage | Tạo URL ký sẵn để tải ảnh lên và đọc ảnh từ Cloudflare R2 |
| packages/ai | Chuỗi gọi mô hình có dự phòng, đọc ảnh, phán quyết, tìm kiếm lai, gợi ý kèo |
| e2e | Kịch bản kiểm thử đầu cuối bằng Playwright |

## Triển khai hệ thống

### Môi trường phát triển cục bộ

Ở máy của từng thành viên, các thành phần hạ tầng chạy trong Docker bằng lệnh `npm run infra:up`: PostgreSQL, RabbitMQ, Redis và MinIO. MinIO cung cấp API tương thích S3 nên được dùng thay cho Cloudflare R2 khi phát triển. Cấu hình của cả hệ thống nằm trong một tệp `.env` duy nhất ở thư mục gốc; mỗi service đọc tệp này khi khởi động. Lệnh `npm run dev` chạy đồng thời sáu service ở các cổng từ 3000 (API Gateway) đến 3005 (community-service), còn giao diện chạy bằng máy chủ phát triển của Vite. Schema cơ sở dữ liệu của từng service được tạo và cập nhật qua migration của Prisma.

### Môi trường vận hành

Bản vận hành được triển khai trên hai nền tảng đám mây (Bảng 6.3). Sơ đồ ở Hình 4.1 cũng thể hiện vị trí của từng thành phần trong môi trường này.

Table: Môi trường triển khai của hệ thống
Widths: 26,22,52
| Thành phần | Nền tảng | Ghi chú |
|---|---|---|
| Web App | Vercel | Build bằng Vite, phục vụ dạng ứng dụng một trang, mọi đường dẫn được chuyển về `index.html` |
| API Gateway và 5 service | Railway | Mỗi service là một dịch vụ riêng, build bằng Nixpacks, tự khởi động lại tối đa 3 lần khi lỗi |
| PostgreSQL | Railway | Một máy chủ, năm schema riêng cho năm service |
| RabbitMQ, Redis | Railway | Trao đổi sự kiện; lưu refresh token và danh sách tài khoản bị khóa |
| Lưu trữ ảnh | Cloudflare R2 | Kho công khai cho ảnh sân, ảnh đại diện, ảnh bài viết; kho riêng tư cho ảnh kết quả trận và chứng từ chi thưởng |
| Thanh toán | SePay | Tạo mã VietQR, gửi webhook tiền vào và tiền ra |
| Mô hình AI | Gemini, Groq, Cloudflare Workers AI, OpenRouter | Chỉ dùng gói miễn phí |

Railway chỉ build lại một service khi có thay đổi trong thư mục của service đó, nên mỗi lần đưa code lên, chỉ những service bị ảnh hưởng được triển khai lại. Mỗi service có lệnh `migrate:prod` gọi `prisma migrate deploy` để áp các migration mới lên cơ sở dữ liệu vận hành. Vì lệnh build tổng của monorepo kiểm tra kiểu cho mọi workspace, một lỗi kiểu ở giao diện cũng có thể làm hỏng việc build backend; do đó nhóm luôn chạy build toàn bộ trước khi đưa code lên. Ngoài ra, ở gói dịch vụ hiện tại, Railway có thể cho service ngủ khi không có truy cập. Các tác vụ hẹn giờ như tự chốt kết quả trận vì vậy được bổ sung cơ chế quét khi có người mở hồ sơ, như đã trình bày ở Chương 5.

## Giao diện người dùng

Các ảnh dưới đây được chụp trên bản vận hành tại địa chỉ `courtin-web.vercel.app` ngày 06/11/2026, với khung nhìn máy tính và giao diện sáng. Một số màn hình chưa chụp được, như màn hình khai kết quả trận bằng ảnh và lịch sân dạng tuần, nên không được đưa vào phần này.

### Giao diện người chơi

Trang chủ là nơi người chơi bắt đầu tìm sân trống theo ngày và khung giờ, xem các sân gần vị trí hiện tại. Bong bóng chat của trợ lý chăm sóc khách hàng nằm ở góc dưới màn hình.

![Trang chủ của người chơi](docs/thesis/screenshots/nc-01-trang-chu.jpg)

Trang tìm sân cho phép lọc theo tên, ngày, khung giờ, bán kính và mức giá. Kết quả có thể xem dạng danh sách hoặc dạng bản đồ.

![Tìm kiếm sân theo bộ lọc](docs/thesis/screenshots/nc-02-tim-san.jpg)

![Tìm sân trên bản đồ](docs/thesis/screenshots/nc-02b-ban-do-san.jpg)

Trang chi tiết cơ sở hiển thị ảnh và danh sách sân con. Từ đây người chơi chọn sân con và các khung giờ liền nhau; hệ thống tính tổng tiền theo biểu giá của từng khung trước khi người chơi xác nhận.

![Chi tiết cơ sở sân](docs/thesis/screenshots/nc-02c-chi-tiet-san.jpg)

![Chọn khung giờ khi đặt sân](docs/thesis/screenshots/nc-03-dat-san.jpg)

Trang tìm kèo có khối Tìm nhanh dùng kết nối WebSocket, bộ lọc danh sách kèo đang mở và nút tạo kèo từ khung giờ người chơi đang giữ.

![Tìm và tạo kèo đấu](docs/thesis/screenshots/nc-04-tim-keo.jpg)

Hồ sơ thi đấu cho biết trình độ tự khai, vị trí xếp hạng, huy hiệu và giải thưởng của người chơi. Bảng xếp hạng được chia theo mùa, theo loại hình đơn hoặc đôi và theo hạng đấu.

![Hồ sơ thi đấu (Player Passport)](docs/thesis/screenshots/nc-05-ho-so-thi-dau.jpg)

![Bảng xếp hạng mùa giải](docs/thesis/screenshots/nc-06-bang-xep-hang.jpg)

### Giao diện chủ sân

Trang tổng quan tài chính của chủ sân cho thấy số dư có thể rút, doanh thu theo kỳ và cách phân bổ giữa phần của chủ sân, phí nền tảng và tiền hoàn cho khách.

![Tổng quan tài chính của chủ sân](docs/thesis/screenshots/cs-01-tong-quan-doanh-thu.jpg)

Chủ sân quản lý danh sách cơ sở, và trong từng cơ sở là thông tin chung, vị trí trên bản đồ, các sân con cùng giờ mở cửa và biểu giá.

![Danh sách cơ sở của chủ sân](docs/thesis/screenshots/cs-02-co-so.jpg)

![Quản lý chi tiết cơ sở và sân con](docs/thesis/screenshots/cs-02b-chi-tiet-co-so.jpg)

Trang quản lý lượt đặt sân có thống kê nhanh, bộ lọc và danh sách booking kèm trạng thái. Khi cần tạm dừng một sân hoặc cả cơ sở, chủ sân chọn một trong ba chế độ ngừng hoạt động; hệ thống hiển thị trước các booking bị ảnh hưởng và số tiền hoàn dự kiến trước khi chủ sân xác nhận.

![Quản lý lượt đặt sân](docs/thesis/screenshots/cs-03-danh-sach-booking.jpg)

![Hộp thoại ngừng hoạt động sân theo ba chế độ](docs/thesis/screenshots/cs-04-ngung-hoat-dong.jpg)

### Giao diện quản trị

Trang tài chính của Admin tổng hợp tiền vào, tiền ra qua ngân hàng, phần đã đối ứng và phần chênh lệch cần xử lý, cùng doanh thu đặt sân, tiền chi ra và tổng số dư các ví. Thẻ đối soát liệt kê các giao dịch SePay chưa gán để Admin gán vào ví, vào yêu cầu rút, hoặc đánh dấu ngoài phạm vi.

![Tổng quan tài chính nền tảng](docs/thesis/screenshots/ad-01-tai-chinh.jpg)

![Đối soát giao dịch SePay](docs/thesis/screenshots/ad-02-doi-soat-sepay.jpg)

Màn hình phúc thẩm kết quả kèo xếp các hồ sơ theo lý do cần Admin xem xét, như ảnh lạ, kháng nghị hay AI không đủ chắc chắn. Admin xem bản khai, bằng chứng, chọn kết quả cuối và xem trước tác động lên tiền và rating trước khi xác nhận, trong thời hạn 48 giờ.

![Admin phúc thẩm kết quả kèo](docs/thesis/screenshots/ad-03-phan-xu-ket-qua-keo.jpg)

Các màn hình còn lại phục vụ việc duyệt hồ sơ chủ sân, kiểm duyệt nội dung cộng đồng và quản lý mùa giải.

![Duyệt hồ sơ chủ sân](docs/thesis/screenshots/ad-04-duyet-chu-san.jpg)

![Kiểm duyệt nội dung cộng đồng](docs/thesis/screenshots/ad-05-kiem-duyet.jpg)

![Quản lý mùa giải](docs/thesis/screenshots/ad-07-mua-giai.jpg)
