# Ý kiến phản biện vòng 1 — bài NCKH 3 (COURTIN microservice)

Nguyên văn do PO cung cấp ngày 01/12/2026. Bản gửi phản biện: "A Microservices-Based Architecture for
Enhancing Performance and Scalability in Badminton Management Platforms" (SSRC, nguồn `../paper-en.md`
trước khi sửa). Mã góp ý (A1, A2…, B1…) dùng chung với `response-to-reviewers.md`.

## Người đánh giá A — Accept (kèm chỉnh sửa)

**Tóm tắt.** Bài báo đo chi phí của các lời gọi đồng bộ qua gateway và giữa các dịch vụ trong back end
COURTIN, một nền tảng đặt sân và ghép trận cầu lông gồm năm dịch vụ (Express/TypeScript, PostgreSQL,
Redis, RabbitMQ). Bốn thí nghiệm được thực hiện trên một laptop: độ trễ do gateway thêm vào, gọi theo lô
so với gọi từng mục, nhân bản dịch vụ matchmaking (1, 2, 4 bản), và tắt từng dịch vụ. Kết quả: gateway
thêm khoảng 2 ms ở tải thấp, nhưng do cấu hình mặc định của thư viện proxy đóng kết nối sau mỗi yêu cầu
nên thất bại 21% ở 300 req/s trong khi CPU dưới 5%; gọi theo lô 200 bản ghi nhanh gấp 7,9 lần; thêm bản
sao matchmaking không tăng thông lượng (dưới 31 req/s, tới 90% lỗi với 4 bản) vì danh sách trận gọi dịch
vụ account một lần cho mỗi trận; tắt một dịch vụ thì 3–4/5 nhóm chức năng vẫn hoạt động.

**Tính mới: Có một số yếu tố mới.** Các hiện tượng được quan sát (N+1 call, phụ thuộc đồng bộ làm nghẽn
khi nhân bản, TIME-WAIT do không giữ kết nối) đều đã được biết đến trong cộng đồng kỹ thuật và trong các
nghiên cứu quy mô lớn (DeathStarBench, trace Alibaba). Giá trị của bài là đo đạc cụ thể trên một hệ thống
nhỏ thật, nguyên nhân tới cấu hình và mã nguồn, và đề xuất một bộ kiểm tra đơn giản cho các nhóm nhỏ.
Đóng góp mang tính kinh nghiệm thực nghiệm hơn là ý tưởng mới.

**Độ vững chắc: Có một số thiếu sót nhỏ.** Phương pháp đo nhìn chung hợp lý: dùng bộ sinh tải vòng mở để
đo gateway, có warm-up, lặp lại điều kiện, xáo trộn thứ tự với seed cố định theo khuyến nghị của
Papadopoulos và cộng sự, giữ toàn bộ dữ liệu thô. Phân tích nguyên nhân dựa trên log và mã thư viện là
điểm mạnh. Các vấn đề cần lưu ý:
- **A1.** Tất cả (năm dịch vụ, bốn bản sao, PostgreSQL, Redis, RabbitMQ trong Docker và bộ sinh tải) chạy
  trên một laptop 4 nhân. Trong thí nghiệm R, tranh chấp CPU giữa các tiến trình có thể là một nguyên
  nhân đáng kể của việc thông lượng giảm khi thêm bản sao. Cần báo cáo mức dùng CPU của từng tiến trình
  để chứng minh nút thắt là account chứ không phải máy.
- **A2.** Kiểm định Mann–Whitney trên tới 3.000 yêu cầu lấy mẫu từ mỗi lần chạy coi các yêu cầu là độc
  lập (giả lặp mẫu). Đơn vị phân tích nên là lần chạy, hoặc cần thống kê theo khối.
- **A3.** Các thay đổi được đề xuất (keep-alive agent, batched lookup, fallback) chưa được triển khai và
  đo lại, nên giả thuyết nhân quả chưa được kiểm chứng. Đây là thí nghiệm quan trọng nhất còn thiếu.

**Trình bày: Tương đối dễ hiểu.** Nội dung được viết rõ ràng, súc tích, câu hỏi nghiên cứu cụ thể và
Impact Statement hữu ích. Tuy nhiên có một số lỗi trình bày cần sửa:
- **A4.** Tiêu đề "…Architecture for Enhancing Performance and Scalability" không khớp với nội dung: bài
  không đề xuất kiến trúc mới và kết quả cho thấy khả năng mở rộng không được cải thiện. Nên đổi thành
  tiêu đề phản ánh nội dung đo đạc.
- **A5.** Hình 2 và Hình 3 nên có thanh sai số hoặc hiển thị từng lần chạy.

**Tài liệu tham khảo.** Tài liệu tham khảo phù hợp, có cả nghiên cứu kinh điển (Dragoni, DeathStarBench,
trace Alibaba, Taibi) và mới (2025–2026), cùng các RFC liên quan. Có thể bổ sung:
- **A6.** Tài liệu về anti-pattern N+1 và chatty API, các mẫu như API composition, BFF hoặc DataLoader,
  liên quan trực tiếp tới vấn đề danh sách trận.
- **A7.** Các nghiên cứu hoặc công cụ đo tải vòng mở và coordinated omission (ví dụ wrk2) để củng cố lựa
  chọn phương pháp đo.

**Khuyến nghị: Accept.** Bài là một nghiên cứu thực nghiệm trung thực, có phân tích nguyên nhân cụ thể và
bài học hữu ích cho nhóm phát triển nhỏ. Đề nghị chấp nhận với chỉnh sửa: sửa tiêu đề và header, báo cáo
CPU từng tiến trình trong thí nghiệm R, và lý tưởng nhất là đo lại sau khi áp dụng các thay đổi đề xuất.

**Điểm mạnh.** Câu hỏi nghiên cứu hẹp, cụ thể, đo trên mã sản phẩm thật (commit cụ thể, chế độ
production). Dùng bộ sinh tải vòng mở và loại bỏ minh bạch các lần chạy vòng kín bị lỗi. Truy nguyên
nguyên nhân tới cấu hình thư viện proxy và mẫu gọi N+1 thay vì chỉ báo cáo số liệu. Công thức đơn giản
(c = 1 + m, S(n), E(n)) giúp người đọc hiểu nhanh. Đề xuất khắc phục cụ thể và khả thi; hạn chế được nêu rõ.

**Điểm yếu.** Mọi thành phần chạy trên một laptop, có thể gây nhiễu do tranh chấp tài nguyên. Số lần lặp
ít; kiểm định thống kê coi các yêu cầu là độc lập. Chưa kiểm chứng các biện pháp khắc phục đề xuất.

**Góp ý cụ thể để cải thiện.**
- **A8.** (1) Áp dụng ba thay đổi đề xuất (keep-alive agent, batched account lookup, fallback) và lặp lại
  thí nghiệm G và R; đây là bằng chứng mạnh nhất cho phân tích nguyên nhân.
- **A9.** (2) Báo cáo mức dùng CPU và bộ nhớ của từng tiến trình (account, các bản sao matchmaking,
  PostgreSQL, bộ sinh tải) trong thí nghiệm R.
- **A10.** (3) Chạy bộ sinh tải trên máy thứ hai, hoặc ít nhất giới hạn CPU cho từng container, để giảm
  tranh chấp tài nguyên.
- **A11.** (4) Báo cáo phân bố mã lỗi ở 300 req/s và cấu hình cổng tạm thời trên Windows để xác nhận giả
  thuyết TIME-WAIT.
- **A12.** (5) Sửa lỗi dữ liệu mồi (17 trận bị kẹt do giá sân bằng 0) hoặc nêu rõ ảnh hưởng của nó tới số
  trận trong danh sách và tới thí nghiệm.

## Người đánh giá B — Revisions Required

- **B1. Tóm tắt.** Bài đo chi phí gateway, batching, khả năng mở rộng dịch vụ matchmaking và ảnh hưởng
  khi một dịch vụ bị dừng trong COURTIN. Ưu điểm: bốn thí nghiệm được tổ chức rõ, có số liệu và truy vết
  nguyên nhân. Hạn chế: số lần lặp ít và load generator chạy cùng máy với dịch vụ, làm giảm khả năng
  khái quát. Góp ý: chạy load generator trên máy riêng và tăng số lần lặp; báo cáo thêm độ biến thiên để
  củng cố kết luận về ngưỡng lỗi và khả năng mở rộng.
- **B2. Tính mới: Có một số yếu tố mới.** Kết quả có giá trị thực tiễn cho hệ thống cụ thể; các hiện
  tượng fan-out, batching và nghẽn phụ thuộc đã được biết đến.
- **B3. Độ vững chắc: Có một số thiếu sót nhỏ.** Đo tải mở và truy vết nguyên nhân là điểm mạnh. Tuy
  vậy, tải sinh trên cùng máy với dịch vụ, số lần lặp chỉ 2–3 và số liệu dừng dịch vụ hạn chế khả năng
  khái quát.
- **B4. Trình bày: Rất rõ ràng, mạch lạc.** Bốn thí nghiệm và các khuyến nghị tương ứng dễ theo dõi;
  bảng và số liệu hỗ trợ tốt cho kết luận.
- **B5. Tài liệu tham khảo.** Tài liệu nền tảng về microservices, hiệu năng và HTTP phù hợp. Nên bổ sung
  so sánh với các nghiên cứu gần đây về gateway connection pooling và fan-out.
- **Khuyến nghị: Revisions Required.**
