=== abstract-en
Badminton is one of the most popular recreational sports in Vietnam, yet the way people book courts and find partners has changed very little. A survey of 50 respondents, 37 of them active players, found that 78.4% of active players still book by phone or chat, 67.6% find it hard to know which slots are free and 54.1% struggle to find partners of a similar level. Automatic refunds were the most wanted function (83.8%), yet only 37.8% trusted an AI to settle match results on its own.

This thesis studies how vision models combined with retrieval-augmented generation (RAG) can confirm match results from scoreboard photos, and applies them in COURTIN, a web platform that connects court owners, players and the badminton community. Players find courts on a map, hold a slot for ten minutes and pay through VietQR or a wallet; a booking can become a match with deposits, whose result is reported with a scoreboard photo and settled when no one objects.

The system is built on a microservices architecture with an API gateway and five services, each owning a PostgreSQL schema and exchanging RabbitMQ events through a transactional outbox. Money is recorded in an append-only double-entry ledger and bank transfers are matched through signed SePay webhooks. In the AI pipeline, the winner and the money are always decided by code, not by the model. On 130 real scoreboard images, the confidence tiers cut wrong readings on the automatic path from 18 to 9; with retrieval, 13 of 16 clear disputes were ruled correctly against 3 of 16 without it. The deployed prototype passes 993 automated tests and all 49 screen-level system tests, with no defect affecting money.

Keywords: vision model, retrieval-augmented generation, match result confirmation, OCR, microservices, online court booking, double-entry ledger, transactional outbox.

=== abstract-vn
Cầu lông là môn thể thao phong trào phổ biến ở Việt Nam, nhưng cách đặt sân và tìm bạn chơi gần như vẫn giữ nguyên như nhiều năm trước. Người chơi vẫn gọi điện hỏi giờ trống và tìm đối thủ trong các nhóm Facebook, Zalo. Khảo sát 50 người, trong đó 37 người đang chơi, cho thấy 78,4% người đang chơi vẫn đặt sân qua điện thoại hoặc tin nhắn, 67,6% khó biết sân còn trống giờ nào và 54,1% khó tìm người cùng trình độ. Hai chức năng được cần nhất là hoàn tiền tự động khi hủy lịch (83,8%) và khiếu nại khi sân không đúng mô tả (81,1%), trong khi chỉ 37,8% tin vào việc để AI tự chốt kết quả trận.

Khóa luận nghiên cứu việc ứng dụng mô hình thị giác kết hợp truy hồi tri thức (RAG) để xác nhận kết quả trận đấu từ ảnh bảng tỉ số, và hiện thực giải pháp trong COURTIN, nền tảng kết nối chủ sân, người chơi và cộng đồng cầu lông trên cùng một hệ thống. Người chơi tìm sân trên bản đồ, giữ chỗ 10 phút, thanh toán bằng VietQR hoặc ví; từ một lượt đặt sân có thể tạo kèo có ký quỹ, khai kết quả bằng ảnh bảng tỉ số và nhận tiền tự động khi đội kia không phản đối. Nền tảng còn có hồ sơ thi đấu với rating, bảng xếp hạng theo mùa và khu vực quản trị.

Hệ thống được xây dựng theo kiến trúc microservices gồm một API Gateway và năm service, mỗi service sở hữu một schema PostgreSQL riêng và giao tiếp qua REST cùng sự kiện RabbitMQ theo mẫu transactional outbox. Tiền được ghi vào sổ cái kế toán kép chỉ ghi thêm, giao dịch ngân hàng được đối soát qua webhook SePay có chữ ký. Trong quy trình có AI, bên thắng và số tiền luôn do mã nguồn quyết định. Trên 130 ảnh bảng tỉ số thật từ 39 trận, chính sách xếp mức tin cậy giảm số ảnh đọc sai được tự chốt từ 18 xuống 9 so với cách đặt ngưỡng trên điểm tự tin của mô hình; với RAG, 13/16 ca tranh chấp rõ ràng được phán đúng so với 3/16 khi không có RAG. Sản phẩm đã được triển khai trên Railway, Vercel, vượt qua 993 kiểm thử tự động và toàn bộ 49 ca kiểm thử hệ thống theo màn hình, không có lỗi nào làm sai tiền.

Từ khóa: mô hình thị giác, RAG, xác nhận kết quả trận đấu, OCR, microservices, đặt sân trực tuyến, sổ cái kế toán kép, transactional outbox.

=== thanks
Lời đầu tiên, nhóm xin gửi lời cảm ơn chân thành đến Ban Giám hiệu Trường Đại học Công nghiệp Thành phố Hồ Chí Minh đã tạo dựng một môi trường học tập và nghiên cứu thuận lợi, để sinh viên có điều kiện thực hiện những đề tài gắn với thực tế.

Nhóm trân trọng cảm ơn Ban Chủ nhiệm Khoa Công nghệ Thông tin cùng quý Thầy Cô trong Khoa. Những năm học vừa qua, quý Thầy Cô không chỉ truyền đạt kiến thức về phân tích thiết kế hệ thống, cơ sở dữ liệu và lập trình, mà còn rèn cho nhóm cách đặt câu hỏi trước một vấn đề và tự tìm lời giải.

Đặc biệt, nhóm bày tỏ lòng biết ơn sâu sắc đến ThS. Huỳnh Nam, giảng viên hướng dẫn, người đã đồng hành từ lúc đề tài chỉ là một ý tưởng cho tới khi trở thành sản phẩm hoàn chỉnh. Mỗi buổi trao đổi là một lần nhóm được góp ý cho bản phân tích, sơ đồ và phiên bản sản phẩm, được đặt những câu hỏi về nhu cầu thật của người dùng, về dòng tiền khi có sự cố, về lý do chọn giải pháp này thay vì giải pháp khác. Nhờ vậy nhóm nhìn bài toán thực tế hơn, tránh được nhiều sai sót và biết dừng lại trước những tính năng chưa cần thiết.

Lời cảm ơn tiếp theo xin gửi đến quý Thầy Cô trong hội đồng và các Thầy Cô phản biện đã dành thời gian đọc và nhận xét khóa luận; đến 50 người chơi và người yêu cầu lông đã trả lời khảo sát, những ý kiến đã trực tiếp định hình thiết kế hệ thống; và đến bạn bè cùng khóa đã góp ý, trao đổi trong suốt quá trình thực hiện.

Sau cùng, nhóm biết ơn gia đình đã luôn động viên và tạo mọi điều kiện để nhóm yên tâm học tập. Do giới hạn về thời gian và kinh nghiệm, khóa luận khó tránh khỏi thiếu sót; nhóm rất mong nhận được góp ý của quý Thầy Cô để tiếp tục hoàn thiện.

Xin chân thành cảm ơn.
