# KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

## Kết luận

### Kết quả về phân tích và thiết kế

Xuất phát từ khảo sát 50 người và việc tìm hiểu hai nền tảng đang hoạt động, nhóm đã xác định được khoảng trống chính của các giải pháp hiện có nằm ở lớp vận hành sân và giao dịch, chứ không phải ở khâu tìm kèo. Khảo sát không chỉ xác nhận nhu cầu mà còn định hướng trực tiếp cho thiết kế: chính sách hoàn tiền được giữ vì 75,7% người chơi thấy hợp lý, tỷ lệ chia tiền sân được để chủ kèo tự chọn vì gần một nửa muốn như vậy, và AI chỉ được giao vai trò đề xuất vì chỉ 37,8% người chơi tin vào việc để AI tự chốt kết quả.

Trên cơ sở đó, nhóm đã phân tích nghiệp vụ và mô hình hóa bằng 5 sơ đồ BPMN, sơ đồ phân rã chức năng, sơ đồ luồng dữ liệu mức 0, một sơ đồ use case tổng quát với 33 use case, 11 đặc tả chi tiết kèm sơ đồ hoạt động và 13 đặc tả rút gọn. Phần thiết kế gồm kiến trúc microservices với năm service nghiệp vụ, sơ đồ tuần tự cho 11 use case chính, mô hình dữ liệu tổng thể và các nhóm API. Các đặc tả được viết lại từ chính mã nguồn đã chạy, nhờ vậy tài liệu phản ánh đúng hành vi thật của hệ thống.

### Kết quả về sản phẩm

Sản phẩm của đề tài là một nền tảng web đã được triển khai trên môi trường đám mây, phục vụ ba nhóm người dùng là người chơi, chủ sân và Admin. Người chơi có thể tìm sân trên bản đồ, đặt sân theo lịch trống, thanh toán bằng VietQR hoặc ví, được hoàn tiền tự động theo chính sách, tạo và tham gia kèo có ký quỹ, khai kết quả trận bằng ảnh và theo dõi trình độ qua Player Passport. Chủ sân quản lý cơ sở, sân con, giá, lịch, lượt đặt sân, doanh thu và rút tiền. Admin duyệt chủ sân, đối soát giao dịch SePay, xử lý tranh chấp và quản lý mùa giải.

Về mặt kỹ thuật, đề tài đã áp dụng được sổ cái kế toán kép, transactional outbox, ràng buộc loại trừ chống đặt trùng, thuật toán Glicko-2 và Elo, cùng một quy trình có AI tham gia nhưng không để AI quyết định thay con người. Kết quả kiểm chứng gồm 993 ca kiểm thử tự động đều đạt, 49 ca kiểm thử hệ thống theo màn hình với 44 ca đạt và không có lỗi nào làm sai tiền. Các phép đo cho thấy chính sách xếp mức tin cậy giảm số ảnh đọc sai được tự chốt từ 18 xuống 9 trên 130 ảnh thật từ 39 trận, và RAG giúp công bố đúng 13/16 ca tranh chấp rõ ràng so với 3/16 khi không có RAG.

Bên cạnh những gì đã làm được, đề tài vẫn còn các hạn chế đã nêu ở Chương 7: năm lỗi giao diện phát hiện qua kiểm thử hệ thống, một số luồng tài chính và quản lý cơ sở còn thiếu sót, điểm nghẽn hiệu năng ở gateway và danh sách kèo, trợ lý chăm sóc khách hàng có phạm vi hẹp, và hệ thống chưa được vận hành với người dùng thật.

### Bài học kinh nghiệm

Qua quá trình thực hiện, nhóm rút ra một số bài học. Thứ nhất, với những chức năng liên quan đến tiền, nên để cơ sở dữ liệu giữ các bất biến quan trọng, như số dư không âm hay không có hai lượt giữ chỗ chồng giờ, thay vì chỉ dựa vào mã nguồn; nhờ vậy một sai sót ở tầng ứng dụng không biến thành mất tiền. Thứ hai, điểm tự tin do mô hình AI tự báo không đáng tin như người ta thường nghĩ, nên mọi chỗ có AI cần thêm các tín hiệu độc lập và một cửa sổ để con người phản đối. Thứ ba, chia hệ thống thành microservices không tự động làm hệ thống dễ mở rộng; các lời gọi đồng bộ giữa service mới là thứ quyết định giới hạn, và cần được đo thay vì giả định. Cuối cùng, kiểm thử tự động và kiểm thử theo màn hình phát hiện những loại lỗi khác nhau: toàn bộ năm lỗi của đợt kiểm thử hệ thống đều nằm ở những chỗ mà kiểm thử tự động không chạm tới.

## Hướng phát triển

### Hoàn thiện chức năng hiện có

- Sửa năm lỗi giao diện phát hiện qua kiểm thử hệ thống: cho phép trả phần còn lại bằng số dư khi chuyển khoản thiếu, giữ nguyên biểu mẫu tranh chấp khi gắn ảnh, hiển thị đúng các câu báo sau khi đổi khung giờ hay rút khỏi kèo, và thay mã nội bộ bằng danh sách lượt đặt sân bị vướng khi chỉnh giờ.
- Cho phép người chơi quay lại thanh toán tiếp một lượt đặt sân đang giữ chỗ sau khi rời trang đặt sân.
- Mở rộng tranh chấp giao dịch cho cả lượt đặt sân thanh toán bằng ví.
- Bổ sung giao diện cho các trường hợp chi thiếu, chi vượt khi đối soát rút tiền; ghi lại Admin đã duyệt hoặc từ chối hồ sơ chủ sân và thông báo cho Admin khi hồ sơ được nộp lại.
- Gói các bước tạo cơ sở và sân con vào một thao tác thống nhất, hỗ trợ nhiều mức giá theo khung giờ ngay từ khi tạo; hiện thực bản đồ nhiệt giờ đông, giờ vắng giúp chủ sân điều chỉnh giá.
- Khắc phục hai điểm nghẽn hiệu năng đã đo được: cấu hình gateway dùng lại kết nối, và chuyển danh sách kèo sang lấy tên người tạo theo lô.

### Tự động hóa tài chính với cổng thanh toán thứ hai

Hạn chế lớn nhất của phân hệ tài chính hiện tại bắt nguồn từ việc SePay chỉ theo dõi giao dịch ngân hàng mà không cung cấp API hoàn tiền hay chi hộ. Vì vậy tiền hoàn luôn về ví trong hệ thống, còn mọi khoản rút tiền và chi thưởng đều cần Admin chuyển khoản thủ công rồi đối soát. Khi số lượng giao dịch tăng, khâu thủ công này sẽ trở thành điểm nghẽn và là nơi dễ phát sinh sai sót nhất.

Hướng phát triển là tích hợp thêm một cổng thanh toán thứ hai có cung cấp API hoàn tiền và API chi hộ. Khi đó, hoàn tiền có thể được trả thẳng về phương thức thanh toán gốc nếu người chơi muốn, yêu cầu rút tiền được chi tự động sau khi qua các bước kiểm tra, và Admin chỉ còn xử lý các trường hợp ngoại lệ. Kiến trúc hiện tại đã chuẩn bị sẵn cho việc này: mọi khoản tiền đều đi qua sổ cái và các trạng thái của yêu cầu rút tiền đã tách bạch giữa chờ chi, đã chi một phần và đã chi, nên cổng mới chỉ cần thay bước "Admin chuyển khoản" bằng một lời gọi API và tiếp tục dùng webhook để xác nhận. Hai cổng cũng có thể chạy song song, trong đó cổng thứ hai đóng vai trò dự phòng khi cổng chính gặp sự cố.

### Mở rộng trợ lý AI chăm sóc khách hàng

Trợ lý chăm sóc khách hàng hiện mới trả lời về chính sách hủy sân và tra cứu lượt đặt sân của chính người hỏi. Bước tiếp theo là mở rộng sang các nhóm câu hỏi người dùng hay gặp: trạng thái thanh toán và hoàn tiền, ví và yêu cầu rút tiền, kèo đang tham gia và kết quả trận. Cách tiếp cận vẫn giữ nguyên nguyên tắc hiện có: mỗi câu trả lời phải dựa trên dữ liệu thật của chính người hỏi hoặc một đoạn chính sách cụ thể, và AI chỉ chọn hoặc diễn đạt lại câu trả lời chứ không tự tạo ra chính sách.

Bên cạnh đó, trợ lý có thể chủ động chuyển tiếp sang người thật: khi không trả lời được hoặc người dùng không hài lòng, trợ lý tạo sẵn một ticket hỗ trợ kèm tóm tắt cuộc trò chuyện để Admin tiếp nhận mà không phải hỏi lại từ đầu. Về lâu dài, các câu hỏi và ticket đã được xử lý có thể trở thành kho tri thức cho trợ lý, theo đúng cách các án lệ đang được dùng cho tầng 2 của tranh chấp kết quả trận. Khi mở rộng, cần giữ yêu cầu bảo vệ dữ liệu cá nhân mà 72% người trả lời khảo sát đã nêu: trợ lý chỉ được đọc dữ liệu của chính người đang hỏi.

### Nghiên cứu và mở rộng

- Thu thập ảnh bảng tỉ số từ các trận đấu thật trên nền tảng, có đủ giờ chụp, để đo lại độ chính xác đọc ảnh với đầy đủ các tín hiệu; bổ sung quy tắc cân bằng chứng cho tầng 2 mà phép đo RAG đã chỉ ra là còn thiếu, và đo tỉ lệ cửa sổ phản đối bắt được các lỗi lọt qua mức Xanh.
- Phát triển các chức năng mà người trả lời khảo sát đề xuất: nhắn tin giữa người chơi với nhau và với chủ sân, cho thuê vợt và dụng cụ tại sân, AI tự xếp cặp và luân phiên người chơi trong một buổi giao lưu.
- Vận hành thử với một số chủ sân và nhóm người chơi thật để đánh giá mức độ hài lòng, đo hiệu năng trên môi trường vận hành và điều chỉnh các quy tắc nghiệp vụ như thời hạn phản đối hay tỉ lệ phí; mở rộng khảo sát sang đối tượng chủ sân.
- Phát triển ứng dụng di động để gửi thông báo đẩy và chụp ảnh bảng tỉ số thuận tiện hơn ngay tại sân.
- Khi lượng người dùng tăng, tách cơ sở dữ liệu của từng service ra máy chủ riêng và bổ sung giám sát, cảnh báo cho các service.
