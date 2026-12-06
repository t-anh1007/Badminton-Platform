# Ảnh giao diện cho Chương 6 (Hiện thực và triển khai)

Chụp ngày 06/11/2026 trên bản production `https://courtin-web.vercel.app`, tài khoản "Tuan Anh Test"
(vai Người chơi và Chủ sân), khung nhìn desktop 1440×900, giao diện sáng. Ảnh JPG, chiều rộng 800 px
(giới hạn của công cụ chụp); nếu cần ảnh nét hơn để in, chụp lại cùng màn hình bằng trình duyệt thường.

## Người chơi

| File | Đường dẫn | Nội dung | Caption đề xuất |
|---|---|---|---|
| `nc-01-trang-chu.jpg` | `/` | Trang chủ, khối tìm sân trống, sân gần bạn, bong bóng chat AI | Hình 6.x Trang chủ của người chơi |
| `nc-02-tim-san.jpg` | `/venues` | Bộ lọc (tên, ngày, khung giờ, bán kính, giá) và danh sách sân | Hình 6.x Tìm kiếm sân theo bộ lọc |
| `nc-02b-ban-do-san.jpg` | `/venues` (chế độ Bản đồ) | Bản đồ OpenStreetMap / Leaflet với vị trí các cơ sở | Hình 6.x Tìm sân trên bản đồ |
| `nc-02c-chi-tiet-san.jpg` | `/venues/:id` | Ảnh sân, danh sách sân con, khối Đặt sân | Hình 6.x Chi tiết cơ sở sân |
| `nc-03-dat-san.jpg` | `/booking?venueId=…` | Chọn 2 khung giờ liền nhau, tóm tắt và tổng tiền (**chưa bấm Xác nhận**) | Hình 6.x Chọn khung giờ khi đặt sân |
| `nc-04-tim-keo.jpg` | `/matches` | Khối Tìm nhanh (realtime), bộ lọc, nút Tạo kèo (hiện chưa có kèo mở) | Hình 6.x Tìm và tạo kèo đấu |
| `nc-05-ho-so-thi-dau.jpg` | `/passport` | Player Passport: khai báo trình độ, vị trí xếp hạng, huy hiệu, giải thưởng | Hình 6.x Hồ sơ thi đấu (Player Passport) |
| `nc-06-bang-xep-hang.jpg` | `/leaderboard` | Bảng xếp hạng theo mùa, đơn/đôi, hạng đấu | Hình 6.x Bảng xếp hạng mùa giải |

## Chủ sân

| File | Đường dẫn | Nội dung | Caption đề xuất |
|---|---|---|---|
| `cs-01-tong-quan-doanh-thu.jpg` | `/manage` | Số dư có thể rút, doanh thu theo kỳ, phân bổ chủ sân / phí nền tảng / hoàn khách | Hình 6.x Tổng quan tài chính của chủ sân |
| `cs-02-co-so.jpg` | `/manage/venues` | Danh sách cơ sở, số sân con, trạng thái hoạt động | Hình 6.x Danh sách cơ sở của chủ sân |
| `cs-02b-chi-tiet-co-so.jpg` | `/manage/venues/:id` | Thông tin, bản đồ, sân con kèm giờ mở và giá | Hình 6.x Quản lý chi tiết cơ sở và sân con |
| `cs-03-danh-sach-booking.jpg` | `/manage/bookings` (Danh sách) | Thống kê lượt đặt, bộ lọc, danh sách booking và trạng thái | Hình 6.x Quản lý lượt đặt sân |
| `cs-04-ngung-hoat-dong.jpg` | Chi tiết cơ sở → Ngừng hoạt động | Ba chế độ ngừng hoạt động (**chỉ mở để chụp, đã bấm Hủy**) | Hình 6.x Hộp thoại ngừng hoạt động sân theo ba chế độ |

## Admin

| File | Đường dẫn | Nội dung | Caption đề xuất |
|---|---|---|---|
| `ad-01-tai-chinh.jpg` | `/admin` | Tiền vào / ra ngân hàng, đã đối ứng, chênh lệch cần xử lý; doanh thu đặt sân; tiền chi ra; tổng số dư các ví | Hình 6.x Tổng quan tài chính nền tảng |
| `ad-02-doi-soat-sepay.jpg` | `/admin?tab=reconciliation` | Hàng chờ đối soát giao dịch SePay chưa gán, thao tác gán ví / gán yêu cầu rút / ngoài phạm vi | Hình 6.x Đối soát giao dịch SePay |
| `ad-03-phan-xu-ket-qua-keo.jpg` | `/admin/match-results` | Hàng chờ tranh chấp kèo theo lý do (ảnh lạ, kháng nghị, AI không đủ chắc…), khai báo và bằng chứng, chọn kết quả cuối, xem trước tác động, SLA 48 giờ | Hình 6.x Admin phúc thẩm kết quả kèo |
| `ad-04-duyet-chu-san.jpg` | `/admin/providers` | Hồ sơ chủ sân chờ duyệt | Hình 6.x Duyệt hồ sơ chủ sân |
| `ad-05-kiem-duyet.jpg` | `/admin/moderation` | Bài viết bị báo cáo, thao tác bác báo cáo / ẩn tạm / gỡ nội dung | Hình 6.x Kiểm duyệt nội dung cộng đồng |
| `ad-06-tai-khoan.jpg` | `/admin/accounts` | Danh sách tài khoản, vai trò, trạng thái, khóa / mở khóa | Hình 6.x Quản lý tài khoản người dùng |
| `ad-07-mua-giai.jpg` | `/admin/seasons` | Mùa đang diễn ra, danh sách mùa giải, tạo mùa tiếp theo | Hình 6.x Quản lý mùa giải |

Khi chụp Admin chỉ mở trang để xem, không bấm thao tác nào.

## Lưu ý trước khi đưa vào báo cáo

- Màn hình không chụp được (khai kết quả trận bằng ảnh, lịch dạng tuần) **không đưa vào báo cáo** (PO chốt 06/11/2026).
- `cs-02` có một cơ sở tên "sân test" (trạng thái Ngừng hoạt động) — nên cắt hoặc đổi tên trước khi chụp lại nếu cần ảnh sạch.
- Ảnh tài chính hiển thị số dư thật của tài khoản thử nghiệm; cân nhắc làm mờ nếu cần.
- **`ad-06-tai-khoan.jpg` lộ email thật của người dùng (vd địa chỉ Gmail)** — bắt buộc làm mờ cột email trước khi đưa vào báo cáo. `ad-04` chỉ có email demo (`@demo.vn`).
