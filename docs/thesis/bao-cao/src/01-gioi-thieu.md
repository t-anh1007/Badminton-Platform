# GIỚI THIỆU

## Bối cảnh và lý do chọn đề tài

### Bối cảnh đề tài

Những năm gần đây, cầu lông trở thành một trong những môn thể thao phong trào được nhiều người lựa chọn nhất ở các thành phố lớn. Môn này không đòi hỏi nhiều người như bóng đá, chi phí thuê sân vừa phải và có thể chơi quanh năm trong nhà thi đấu. Ở Thành phố Hồ Chí Minh, số lượng sân cầu lông tư nhân tăng nhanh, từ những cơ sở hai ba sân trong hẻm đến các nhà thi đấu có cả chục sân con. Đi cùng với đó là một cộng đồng người chơi đông đảo, phần lớn là sinh viên và người đi làm trẻ, thường chơi theo nhóm cố định hoặc "giao lưu" với người lạ để có đủ người.

Tuy vậy, cách người chơi tiếp cận sân và tìm bạn chơi gần như vẫn giữ nguyên. Muốn đặt sân, người chơi gọi điện hoặc nhắn tin cho chủ sân, hỏi khung giờ còn trống, chờ chủ sân kiểm tra sổ rồi chuyển khoản giữ chỗ. Chủ sân thì ghi lịch trên giấy hoặc bảng tính, tự đối chiếu tiền chuyển khoản với từng khách và phải nhớ ai đã hủy, ai còn nợ. Ở phía cộng đồng, việc tìm người chơi diễn ra chủ yếu trong các nhóm Facebook, Zalo: người đăng bài ghi giờ, sân, "trình độ trung bình yếu", rồi để số điện thoại cho người quan tâm liên hệ. Thông tin vừa rời rạc, vừa khó kiểm chứng, và không có cơ chế nào ràng buộc trách nhiệm khi một người hẹn rồi không đến.

Một số nền tảng như Pengo hay GiaoLuuCauLong.com đã bắt đầu chuẩn hóa bài tìm kèo thành dữ liệu có cấu trúc và cho phép lọc theo khu vực, trình độ, giá. Đây là bước tiến đáng ghi nhận, nhưng các nền tảng này vẫn dừng lại ở việc kết nối người với người. Việc đặt sân theo lịch trống thực tế, thanh toán, hoàn tiền khi hủy, đối soát doanh thu cho chủ sân hay xử lý tranh chấp kết quả trận vẫn diễn ra bên ngoài hệ thống.

### Vấn đề cần giải quyết

Từ thực tế trên, có thể nhìn thấy ba nhóm vấn đề đan xen với nhau. Nhóm thứ nhất thuộc về **thông tin**: lịch trống và giá sân không được công khai theo thời gian thực, nên người chơi phải hỏi từng nơi. Nhóm thứ hai thuộc về **giao dịch**: tiền đặt sân, tiền hoàn khi hủy và doanh thu của chủ sân đều dựa vào thỏa thuận miệng và chuyển khoản thủ công, không có xác nhận hay sổ sách chung giữa hai bên. Nhóm thứ ba thuộc về **cộng đồng**: việc tìm người cùng trình độ, giữ cam kết tham gia và chốt kết quả trận khi có tiền đặt cọc đều chưa có cơ chế ràng buộc.

Ba nhóm vấn đề này không thể giải quyết riêng rẽ. Một kèo đấu cần một khung giờ sân đã được giữ thật, một khoản ký quỹ được giữ an toàn và một quy trình chốt kết quả đủ công bằng để chia tiền. Trong đó, khâu chốt kết quả là khó nhất: nếu chỉ để người chơi tự gõ tỉ số thì rất dễ khai sai, còn nếu mọi kết quả đều chờ người quản trị duyệt thì không thể mở rộng. Cách làm quen thuộc ngoài sân là chụp lại bảng tỉ số sau trận, nên câu hỏi đặt ra là liệu có thể dùng AI đọc ảnh bảng tỉ số và hỗ trợ phân xử khi hai đội bất đồng, mà vẫn không để AI quyết định thay con người ở những chỗ liên quan tới tiền.

Từ đó nhóm chọn đề tài **"Nghiên cứu và ứng dụng mô hình thị giác kết hợp truy hồi tri thức (RAG) trong xác nhận kết quả trận đấu cho nền tảng kết nối cộng đồng cầu lông"**. Trọng tâm nghiên cứu là quy trình xác nhận kết quả trận có AI tham gia: mô hình thị giác đọc ảnh bảng tỉ số, mã nguồn kiểm tra luật và xếp mức tin cậy, còn khi có tranh chấp thì mô hình ngôn ngữ kết hợp truy hồi luật và án lệ (RAG) soạn phán quyết tạm. Môi trường ứng dụng là COURTIN, một nền tảng mà nhóm xây dựng trọn vẹn: chủ sân quản lý lịch và doanh thu, người chơi đặt sân và thanh toán trực tuyến, tạo kèo có ký quỹ và ghép đối thủ cùng trình độ. Chính vì kết quả trận kéo theo tiền ký quỹ thật, bài toán AI ở đây không chỉ là đọc đúng, mà là biết khi nào được phép tin vào kết quả đọc.

## Khảo sát nhu cầu người chơi

### Thiết kế khảo sát và mô tả mẫu

Để có căn cứ thay vì chỉ dựa vào cảm nhận, nhóm thực hiện một khảo sát trực tuyến bằng Google Biểu mẫu gồm 21 câu hỏi, chia thành bốn phần: thông tin chung (Câu 1–4), thói quen và khó khăn khi chơi (Câu 5–10, chỉ dành cho người đang chơi), đánh giá các chức năng và chính sách dự kiến (Câu 11–15) và đánh giá chung về nền tảng (Câu 16–21). Người chưa chơi cầu lông được chuyển thẳng tới phần đánh giá chung. Bảng hỏi đầy đủ được trình bày ở Phụ lục A.

Bảng hỏi được gửi qua các kênh của nhóm tới người chơi và người quan tâm tới cầu lông, theo hình thức chọn mẫu thuận tiện. Khảo sát thu được **50 phản hồi** trong khoảng từ ngày 05/11/2026 đến ngày 17/11/2026, trong đó **37 người đang chơi cầu lông** (74%) trả lời đầy đủ phần câu hỏi về thói quen và chức năng, 13 người chưa chơi nhưng quan tâm chỉ trả lời phần đánh giá chung. Câu 21 (email đăng ký dùng thử) không được đưa vào phân tích để bảo vệ thông tin cá nhân của người trả lời.

Table: Đặc điểm mẫu khảo sát
Widths: 26,74
| Tiêu chí | Kết quả |
|---|---|
| Số phản hồi | 50 (37 người đang chơi, 13 người chưa chơi nhưng quan tâm) |
| Độ tuổi | 18–22 tuổi: 32 người (64%); 23–30 tuổi: 11 (22%); 31–40 tuổi: 4 (8%); dưới 18 tuổi: 2 (4%); trên 40 tuổi: 1 (2%) |
| Nghề nghiệp | Sinh viên 25 (50%); nhân viên văn phòng 13 (26%); kinh doanh 6 (12%); freelancer 3 (6%); học sinh 1; khác 2 |
| Khu vực | TP. Hồ Chí Minh 36 (72%); Lâm Đồng 3; Hà Nội 3; Thanh Hóa, Đắk Lắk, Đà Nẵng, nước ngoài mỗi nơi 1; không ghi rõ 4 |
| Tần suất chơi (n = 37) | 2–3 buổi/tuần: 11 (29,7%); 1 buổi/tuần: 10 (27,0%); vài buổi/tháng: 8 (21,6%); hiếm khi: 5 (13,5%); từ 4 buổi/tuần: 3 (8,1%) |
| Trình độ tự đánh giá (n = 37) | Trung bình 14 (37,8%); Trung bình khá 7 (18,9%); Bán chuyên 6 (16,2%); Mới chơi 5 (13,5%); Yếu 5 (13,5%) |

Mẫu khảo sát nghiêng về người chơi trẻ: gần hai phần ba ở độ tuổi 18–22 và một nửa là sinh viên. Trong số người đang chơi, 24/37 người (64,9%) chơi ít nhất một buổi mỗi tuần, tức là nhóm có nhu cầu đặt sân đều đặn. Câu hỏi về trình độ dùng đúng năm bậc mà hệ thống áp dụng cho Player Passport (Mới chơi, Yếu, Trung bình, Trung bình khá, Bán chuyên). Mọi bậc đều có người chọn, nhiều nhất là bậc Trung bình. Điều này cho thấy thang năm bậc đủ quen thuộc để người chơi tự xếp mình mà không cần giải thích thêm.

### Thói quen đặt sân và tìm bạn chơi

Về cách đặt sân hiện nay, 29/37 người (78,4%) vẫn gọi điện hoặc nhắn tin trực tiếp cho sân. Khoảng một nửa phải đến tận nơi (54,1%) hoặc nhờ các nhóm Facebook, Zalo (51,4%). Chỉ 11 người (29,7%) từng đặt qua website hoặc ứng dụng. Vì câu hỏi cho chọn nhiều đáp án, phần lớn người chơi đang dùng cùng lúc hai, ba cách khác nhau, nghĩa là chưa có kênh nào đủ tiện để thay thế hẳn các kênh còn lại.

![Cách người chơi đặt sân hiện nay](docs/assets/khao-sat/KS-cach-dat-san.png)

Về việc tìm người chơi cùng, gần như tất cả (36/37, tức 97,3%) chơi với nhóm bạn cố định, gần một nửa (48,6%) có tìm thêm qua các nhóm Facebook, Zalo. Số người từng dùng các nền tảng chuyên biệt còn rất ít: 4 người dùng GiaoLuuCauLong.com và 3 người dùng Pengo. Kết quả này cho thấy hai điều. Thứ nhất, người chơi có thói quen chơi theo nhóm, nên nền tảng cần hỗ trợ việc mời đồng đội có sẵn chứ không chỉ ghép người lạ. Thứ hai, các nền tảng tìm kèo hiện có chưa phổ biến trong nhóm được khảo sát, nên vẫn còn chỗ cho một giải pháp mới.

### Khó khăn thường gặp

Khi được hỏi về khó khăn thường gặp (Hình 1.2), vấn đề được chọn nhiều nhất là "khó biết sân còn trống giờ nào" (25/37, 67,6%), tiếp theo là "phải liên hệ nhiều sân mới đặt được" (23/37, 62,2%). Hai vấn đề kế tiếp liên quan tới tiền và người: "hủy lịch không biết có được hoàn tiền không" (56,8%) và "khó tìm người cùng trình độ" (54,1%). Gần một phần ba người trả lời từng gặp tình trạng người đã hẹn bỏ kèo hoặc không đến (32,4%) và cho rằng giá sân không rõ ràng (29,7%).

![Khó khăn thường gặp khi đặt sân và tìm bạn chơi](docs/assets/khao-sat/KS-kho-khan-thuong-gap.png)

Khi tách theo trình độ, khó khăn "khó tìm người cùng trình độ" tăng dần theo bậc: không người Mới chơi nào chọn, nhưng có 9/14 người Trung bình và 5/6 người Bán chuyên chọn. Người chơi càng giỏi thì càng khó tìm đối thủ ngang sức trong nhóm bạn quen. Đây là căn cứ để hệ thống không chỉ cho lọc kèo theo bậc tự khai mà còn tính điểm phù hợp dựa trên rating thật sau các trận đấu.

Câu 10 đo mức độ đồng ý với năm nhận định trên thang năm mức (Hình 1.3). Nhận định được đồng ý nhiều nhất là "muốn xem lịch trống và đặt sân ngay, không cần gọi điện" (28/37 người đồng ý hoặc rất đồng ý, 75,7%). Nhận định "từng bị ảnh hưởng vì người khác bỏ kèo sát giờ" có tổng mức đồng ý 64,9% nhưng lại có số người "rất đồng ý" cao nhất (15 người), tức là ai đã gặp thì bị ảnh hưởng khá nặng. Hơn một nửa (56,8%) muốn có hồ sơ trình độ để người khác tham khảo trước khi ghép kèo.

![Mức độ đồng ý với các nhận định về đặt sân và ghép kèo](docs/assets/khao-sat/KS-muc-do-dong-y.png)

### Nhu cầu chức năng và chính sách

Câu 11 cho người đang chơi đánh giá mức độ cần thiết của 11 chức năng dự kiến (Hình 1.4). Ba chức năng được đánh giá "cần" và "rất cần" nhiều nhất đều liên quan đến tiền và lịch sân: hoàn tiền tự động khi hủy lịch (83,8%), gửi khiếu nại khi sân không đúng mô tả (81,1%) và tìm sân trên bản đồ kèm lịch trống (78,4%). Các chức năng về hồ sơ trình độ, bảng xếp hạng và khai kết quả bằng ảnh cùng đạt 70,3%. Nhóm chức năng còn lại, gồm thanh toán VietQR hoặc ví, kèo có ký quỹ, cộng đồng, giữ chỗ 10 phút, AI gợi ý kèo và trợ lý AI, dao động trong khoảng 62–65%.

![Mức độ cần thiết của các chức năng đề xuất](docs/assets/khao-sat/KS-chuc-nang-can-thiet.png)

Table: Mức độ cần thiết của các chức năng (n = 37)
Widths: 52,16,16,16
| Chức năng | Cần + Rất cần | Bình thường | Ít cần + Không cần |
|---|---|---|---|
| Hoàn tiền tự động khi hủy lịch | 31 (83,8%) | 5 | 1 |
| Gửi khiếu nại khi sân không đúng mô tả | 30 (81,1%) | 5 | 2 |
| Tìm sân trên bản đồ và xem lịch trống | 29 (78,4%) | 7 | 1 |
| Hồ sơ trình độ và bảng xếp hạng theo mùa giải | 26 (70,3%) | 10 | 1 |
| Khai kết quả trận bằng ảnh, AI đọc tỉ số | 26 (70,3%) | 8 | 3 |
| Thanh toán bằng VietQR hoặc số dư ví | 24 (64,9%) | 12 | 1 |
| Tạo kèo và tham gia kèo có ký quỹ | 24 (64,9%) | 11 | 2 |
| Đăng bài và bình luận trong cộng đồng | 24 (64,9%) | 11 | 2 |
| Giữ chỗ 10 phút trong lúc thanh toán | 23 (62,2%) | 13 | 1 |
| AI gợi ý kèo phù hợp trình độ | 23 (62,2%) | 13 | 1 |
| Chat với trợ lý AI để được hỗ trợ | 23 (62,2%) | 10 | 4 |

Ba câu tiếp theo hỏi ý kiến về các chính sách mà nhóm dự định áp dụng. Với chính sách hủy sân (còn từ 24 giờ hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn), 28/37 người (75,7%) cho là hợp lý, chỉ 2 người cho rằng chính sách quá thoáng và bất lợi cho chủ sân. Với yêu cầu nộp trước phần tiền để giữ chỗ trong kèo, 24 người (64,9%) sẵn sàng tham gia, trong đó 9 người chỉ sẵn sàng nếu số tiền nhỏ; 11 người còn cân nhắc và 2 người không đồng ý. Về tỷ lệ chia tiền sân giữa đội thua và đội thắng, gần một nửa (17 người, 45,9%) muốn được chọn tùy từng kèo, 10 người thích chia đều 5:5, 7 người chọn 6:4 và 3 người chọn 7:3.

Table: Ý kiến về các chính sách dự kiến (n = 37)
Widths: 34,66
| Chính sách | Kết quả |
|---|---|
| Hoàn tiền theo mốc 24 giờ / 6 giờ (Câu 12) | Hợp lý 28 (75,7%); chưa có ý kiến 7 (18,9%); quá thoáng, bất lợi cho chủ sân 2 (5,4%) |
| Nộp trước tiền giữ chỗ khi vào kèo (Câu 13) | Sẵn sàng 15 (40,5%); sẵn sàng nếu số tiền nhỏ 9 (24,3%); cân nhắc 11 (29,7%); không 2 (5,4%) |
| Tỷ lệ chia tiền sân thua : thắng (Câu 14) | Tùy từng kèo, muốn được chọn 17 (45,9%); 5:5 10 (27,0%); 6:4 7 (18,9%); 7:3 3 (8,1%) |
| AI đọc ảnh và tự chốt nếu không ai phản đối (Câu 15) | Rất tin tưởng 3 (8,1%); tin tưởng 11 (29,7%); bình thường 20 (54,1%); rất không tin tưởng 3 (8,1%) |

Câu 15 là câu hỏi duy nhất mà nhóm "bình thường" chiếm quá nửa. Chỉ 14/37 người (37,8%) tin tưởng hoặc rất tin tưởng việc AI đọc ảnh bảng tỉ số rồi tự chốt kết quả khi đội kia không phản đối (Hình 1.5). Người chơi không phản đối ý tưởng, nhưng cũng chưa sẵn lòng giao kết quả trận, kéo theo tiền ký quỹ, cho AI.

![Mức độ tin tưởng việc AI tự chốt kết quả trận](docs/assets/khao-sat/KS-tin-tuong-ai.png){"maxWcm":13}

### Mức độ sẵn sàng và rào cản khi sử dụng

Phần đánh giá chung dành cho cả 50 người trả lời. Có 31 người (62%) đánh giá nền tảng hữu ích hoặc rất hữu ích và 32 người (64%) sẵn sàng hoặc chắc chắn sẽ sử dụng; chỉ 3 người cho là không hữu ích và 2 người không muốn dùng. Mức sẵn sàng ở nhóm đang chơi (25/37, 67,6%) cao hơn nhóm chưa chơi (7/13, 53,8%), phù hợp với việc nền tảng hướng tới người đã có nhu cầu đặt sân. Khi được hỏi muốn dùng chức năng nào nhất, 42% chọn đặt sân và thanh toán trực tuyến, 18% chọn tìm kèo và ghép người chơi, 18% chọn AI gợi ý kèo, 14% chọn khai kết quả trận bằng ảnh và 8% chọn bảng xếp hạng, hồ sơ trình độ.

Table: Đánh giá chung về nền tảng (n = 50)
Widths: 34,66
| Câu hỏi | Kết quả |
|---|---|
| Mức độ hữu ích (Câu 16) | Rất hữu ích 8 (16%); hữu ích 23 (46%); bình thường 16 (32%); không hữu ích 1 (2%); rất không hữu ích 2 (4%) |
| Sẵn sàng sử dụng (Câu 17) | Chắc chắn có 10 (20%); có 22 (44%); cân nhắc 16 (32%); không 2 (4%) |
| Chức năng muốn dùng nhất (Câu 18) | Đặt sân và thanh toán trực tuyến 21 (42%); tìm kèo và ghép người chơi 9 (18%); AI gợi ý kèo 9 (18%); khai kết quả trận bằng ảnh 7 (14%); bảng xếp hạng và hồ sơ trình độ 4 (8%) |

Câu 19 hỏi điều gì khiến người trả lời ngần ngại (Hình 1.6). Bốn lý do hàng đầu đều xoay quanh niềm tin: lo ngại dữ liệu cá nhân (36/50, 72%), lo ngại an toàn khi thanh toán (68%), không tin AI đọc đúng kết quả (56%) và lo hoàn tiền chậm hoặc sai (52%). Các lý do về quy mô, như chưa có nhiều sân gần mình, chưa có nhiều người chơi hay đã quen cách hiện tại, cùng ở mức 36%. Chỉ 8 người (16%) không có điều gì ngần ngại.

![Lý do khiến người dùng ngần ngại sử dụng nền tảng](docs/assets/khao-sat/KS-ly-do-ngan-ngai.png)

Câu 20 là câu hỏi mở về chức năng cần bổ sung, nhận được 27 câu trả lời, trong đó khoảng một nửa có nội dung cụ thể. Đề xuất lặp lại nhiều nhất là cho thuê vợt, dụng cụ và bán đồ uống tại sân (3 người). Các đề xuất khác gồm nhắn tin trực tiếp giữa người chơi với nhau và với chủ sân, tìm sân gần vị trí hiện tại, AI tự xếp cặp và luân phiên người chơi theo trình độ, tạo lịch chơi tự động, bảo vệ dữ liệu người dùng khi dùng AI và huấn luyện AI kỹ hơn.

### Những phát hiện rút ra từ khảo sát

Từ số liệu trên, nhóm rút ra sáu phát hiện chính và chuyển chúng thành các quyết định thiết kế cụ thể. Bảng 1.5 tóm tắt mối liên hệ giữa phát hiện, số liệu và quyết định; các quyết định này được phân tích chi tiết ở Chương 3 và hiện thực ở các chương sau.

Table: Phát hiện từ khảo sát và quyết định thiết kế tương ứng
Widths: 30,24,46
| Phát hiện | Số liệu | Quyết định thiết kế |
|---|---|---|
| Lịch trống không minh bạch là khó khăn lớn nhất | 67,6% khó biết sân còn trống; 75,7% muốn đặt ngay không cần gọi | Lịch trống theo từng sân con, cập nhật theo thời gian thực; giữ chỗ 10 phút trong lúc thanh toán; ràng buộc cơ sở dữ liệu chống đặt trùng |
| Tiền hoàn và khiếu nại là chức năng được cần nhất | 83,8% cần hoàn tiền tự động; 81,1% cần khiếu nại; 75,7% thấy chính sách hủy hợp lý | Giữ nguyên chính sách 24 giờ / 6 giờ; hoàn tiền tự động vào ví; tranh chấp giao dịch trong 24 giờ sau ca chơi |
| Người chơi giỏi khó tìm đối thủ ngang sức | 5/6 người Bán chuyên, 9/14 người Trung bình gặp khó | Player Passport năm bậc kèm rating Glicko-2; gợi ý kèo theo độ lệch rating thay vì chỉ theo bậc tự khai |
| Bỏ kèo sát giờ gây ảnh hưởng nặng | 64,9% bị ảnh hưởng, 15 người rất đồng ý | Ký quỹ khi vào kèo; sau hạn chốt không được rút; có luồng báo vắng mặt |
| Người chơi muốn tự chọn cách chia tiền | 45,9% muốn chọn tùy từng kèo | Chủ kèo chọn tỷ lệ 5:5, 6:4 hoặc 7:3 khi tạo kèo, tỷ lệ được khóa sau khi mở kèo |
| Niềm tin là rào cản lớn nhất, nhất là với AI | 72% lo dữ liệu cá nhân, 68% lo an toàn thanh toán; chỉ 37,8% tin AI tự chốt | AI chỉ đọc ảnh và đề xuất, mã nguồn quyết định bên thắng và số tiền; luôn có cửa sổ phản đối, kháng nghị và Admin phúc thẩm; ảnh bằng chứng lưu ở kho riêng tư |

Phát hiện cuối cùng có ảnh hưởng rộng nhất. Nó giải thích vì sao nhóm không đưa AI vào những chỗ có quyền quyết định, mà chỉ dùng AI để giảm việc gõ tay và giảm tải cho Admin. Nó cũng là lý do các yêu cầu phi chức năng ở Chương 3 tập trung vào bảo mật và toàn vẹn giao dịch.

## Các nền tảng hiện có

### Nền tảng Pengo

Pengo là nền tảng kết nối người chơi với "host", tức người đứng ra tổ chức trận, cho nhiều môn thể thao như cầu lông, bóng đá, pickleball, tennis. Khi khảo sát vào tháng 7/2026, nhóm ghi nhận Pengo có bảng tin các trận đang tuyển người, cho phép lọc theo môn, thành phố, quận huyện, sân, mức giá, ngày và khung giờ. Host có công cụ tạo trận, xác định số slot, chia giá theo nhóm người chơi và nhận thanh toán qua PayOS hoặc tại sân. Ngoài ra Pengo có danh bạ sân, giải đấu và bảng xếp hạng người chơi tích cực theo tuần, tháng.

Điểm mạnh của Pengo là đã chuẩn hóa bài tìm kèo thành dữ liệu có cấu trúc và tạo được động lực cho host quay lại. Tuy nhiên, danh sách sân của Pengo vẫn thiên về danh bạ địa điểm, chưa có lịch trống thời gian thực hay luồng đặt sân trực tiếp với chủ sân. Trình độ người chơi phần lớn là tự khai báo, và nhóm chưa thấy cơ chế đủ sâu để xử lý việc bỏ kèo, tranh chấp hay hoàn tiền.

### Website GiaoLuuCauLong.com

GiaoLuuCauLong.com là website chuyên biệt cho cầu lông, tập trung vào việc tìm ca giao lưu theo địa điểm. Trải nghiệm chính là danh sách kết hợp bản đồ: người chơi chọn khu vực, xem các ca giao lưu gần mình, lọc theo trình độ, ngày giờ, giá, số người và giới tính. Website mô hình hóa được lịch chơi lặp lại hằng tuần, nên một tin đăng có thể sinh ra nhiều ca sắp tới. Khi người chơi chọn một ca cụ thể, website mới hiển thị số điện thoại người đăng để liên hệ.

So với Pengo, phạm vi của GiaoLuuCauLong.com hẹp hơn nhưng trải nghiệm bản đồ và lịch lặp rõ ràng hơn. Ngược lại, website chưa có thanh toán, quản lý người tham gia, thông báo thời gian thực hay công cụ quản lý cho chủ sân. Chức năng "Tìm sân đấu" xuất hiện trên giao diện nhưng khi thử nghiệm chưa trả về danh sách sân.

### So sánh và khoảng trống

Bảng 1.6 tổng hợp các chức năng chính của hai nền tảng trên và đối chiếu với định hướng của đề tài.

Table: So sánh chức năng giữa các nền tảng hiện có và COURTIN
Widths: 34,22,22,22
| Chức năng | Pengo | GiaoLuuCauLong.com | COURTIN (đề tài) |
|---|---|---|---|
| Tìm kèo theo khu vực, trình độ, giá | Có | Có | Có |
| Bản đồ tích hợp | Liên kết Google Maps | Có, nổi bật | Có (OpenStreetMap) |
| Danh sách sân | Danh bạ địa điểm | Có trên giao diện, chưa hoạt động | Có, kèm lịch trống từng sân con |
| Đặt sân theo lịch trống, giữ chỗ | Chưa thấy | Chưa thấy | Có, giữ chỗ 10 phút |
| Thanh toán trực tuyến | PayOS / tại sân (cho trận) | Chưa thấy | VietQR và ví nội bộ |
| Hoàn tiền theo chính sách hủy | Chưa thấy | Chưa thấy | Có, tự động vào ví |
| Công cụ quản lý cho chủ sân | Chưa thấy | Chưa thấy | Lịch, biểu giá, doanh thu, rút tiền |
| Ký quỹ khi tham gia kèo | Chưa thấy | Chưa thấy | Có |
| Ghi nhận và xử lý kết quả trận | Chưa thấy | Chưa thấy | Khai bằng ảnh, AI đọc tỉ số, tranh chấp hai tầng |
| Hồ sơ trình độ, xếp hạng | Bảng xếp hạng người chơi tích cực | Chưa thấy | Player Passport, rating, bảng xếp hạng mùa |
| Cộng đồng, hỗ trợ | Gắn với mạng xã hội | Báo vi phạm | Bài viết, báo cáo vi phạm, ticket, trợ lý AI |

Qua so sánh, nhóm nhận thấy khoảng trống lớn nhất không nằm ở việc tìm kèo, vì hai nền tảng trên đã làm khá tốt, mà nằm ở **lớp vận hành sân và giao dịch**: lịch trống thực tế, thanh toán, hoàn tiền, đối soát doanh thu cho chủ sân, và một cơ chế công bằng để chốt kết quả trận khi có tiền đặt cọc. Kết quả khảo sát củng cố nhận định này: ba chức năng được cần nhất đều thuộc lớp vận hành, trong khi chỉ 7/37 người từng dùng Pengo hoặc GiaoLuuCauLong.com. Đây là phần nhóm tập trung giải quyết trong đề tài.

## Mục tiêu đề tài

### Mục tiêu tổng quát

Nghiên cứu và ứng dụng mô hình thị giác kết hợp RAG để xác nhận kết quả trận đấu một cách an toàn, có đo đạc độ chính xác, trong một nền tảng web hoàn chỉnh, triển khai được trên môi trường thật, kết nối ba nhóm người dùng là chủ sân, người chơi và quản trị viên. Nền tảng phải giải quyết trọn vẹn hành trình từ tìm sân, đặt sân, thanh toán, chơi, cho đến khi tiền về tài khoản chủ sân; đồng thời hỗ trợ người chơi tìm đối thủ cùng trình độ và chốt kết quả trận một cách minh bạch.

### Mục tiêu cụ thể

- Khảo sát nhu cầu người chơi và các nền tảng hiện có để xác định khoảng trống cần giải quyết.
- Nghiên cứu và hiện thực quy trình xác nhận kết quả trận có AI tham gia: mô hình thị giác đọc ảnh bảng tỉ số, chính sách xếp mức tin cậy dựa trên các tín hiệu độc lập với mô hình, phán quyết tạm cho tranh chấp bằng kỹ thuật RAG; đo độ chính xác của từng bước trên bộ dữ liệu thử nghiệm.
- Phân tích nghiệp vụ đặt sân, tài chính và ghép kèo; mô hình hóa bằng BPMN, sơ đồ phân rã chức năng, sơ đồ luồng dữ liệu, sơ đồ use case, sơ đồ hoạt động và sơ đồ tuần tự.
- Thiết kế hệ thống theo kiến trúc microservices: tách năm service theo miền nghiệp vụ, mỗi service sở hữu dữ liệu riêng, giao tiếp qua REST và sự kiện bất đồng bộ.
- Xây dựng phân hệ tài chính dựa trên sổ cái kế toán kép, hỗ trợ thanh toán VietQR qua SePay, ví nội bộ, hoàn tiền, rút tiền và đối soát.
- Xây dựng phân hệ kèo đấu có ký quỹ, hồ sơ trình độ (Player Passport) dùng thuật toán Glicko-2 và bảng xếp hạng theo mùa.
- Kiểm thử tự động ở mức đơn vị và tích hợp, kiểm thử hệ thống theo màn hình và triển khai sản phẩm lên môi trường đám mây.

## Đối tượng và phạm vi của đề tài

### Đối tượng sử dụng

- **Khách:** người chưa đăng nhập, được xem sân, kèo, bảng xếp hạng và bài viết công khai.
- **Người chơi:** đặt sân, thanh toán, tạo và tham gia kèo, khai kết quả, tham gia cộng đồng.
- **Chủ sân:** người chơi đã được duyệt hồ sơ, quản lý cơ sở, sân con, lịch, giá, lượt đặt sân và doanh thu.
- **Quản trị viên (Admin):** duyệt chủ sân, xử lý rút tiền, đối soát, phân xử tranh chấp, kiểm duyệt nội dung và quản lý mùa giải.

### Phạm vi chức năng

Đề tài bao gồm 33 use case thuộc năm phân hệ: tài khoản, sân và đặt sân, tài chính, kèo đấu và kết quả trận, cộng đồng và hỗ trợ, cùng nhóm chức năng quản trị. Trong đó, 11 use case có nhiều quy tắc nghiệp vụ và liên quan trực tiếp đến tiền được phân tích chi tiết ở Chương 3, thiết kế ở Chương 4 và kiểm thử theo màn hình ở Chương 7.

### Giới hạn của đề tài

- Hệ thống là ứng dụng web, chưa có ứng dụng di động riêng.
- Cổng thanh toán SePay không cung cấp API hoàn tiền và chi hộ, nên hoàn tiền được ghi vào ví trong hệ thống, còn việc chuyển tiền ra ngân hàng do Admin thực hiện thủ công và được đối soát tự động qua webhook.
- Phần AI chỉ đọc ảnh và đề xuất; mọi quyết định về bên thắng và số tiền đều do mã nguồn thực hiện. Độ chính xác của AI được đo trên bộ dữ liệu thử nghiệm trong đề tài nghiên cứu khoa học của cùng nhóm tác giả, chưa đo trên dữ liệu vận hành thật.
- Khảo sát chỉ hướng tới người chơi, chưa khảo sát chủ sân.
- Bản đồ nhiệt giờ đông, giờ vắng cho chủ sân đã được đặc tả nhưng chưa được hiện thực trong phạm vi khóa luận.

## Phương pháp thực hiện

### Phương pháp nghiên cứu

Nhóm kết hợp bốn phương pháp. Phương pháp **khảo sát** gồm khảo sát người dùng bằng bảng hỏi và khảo sát trực tiếp hai nền tảng Pengo, GiaoLuuCauLong.com để tìm khoảng trống. Phương pháp **nghiên cứu tài liệu** được dùng để tìm hiểu các mẫu kiến trúc microservices, transactional outbox, sổ cái kế toán kép, thuật toán xếp hạng Glicko-2, Elo và kỹ thuật RAG. Phương pháp **mô hình hóa** dùng BPMN và UML để biểu diễn nghiệp vụ, yêu cầu và thiết kế. Cuối cùng, phương pháp **thực nghiệm** được dùng để xây dựng sản phẩm, kiểm chứng bằng kiểm thử tự động, kiểm thử hệ thống và đo đạc trên bộ dữ liệu thử nghiệm.

### Quy trình phát triển

Sản phẩm được phát triển theo ba giai đoạn tăng dần. Giai đoạn 1 tập trung vào tài khoản, sân, đặt sân và tài chính, là nền móng cho các phần sau. Giai đoạn 2 bổ sung kèo đấu, Player Passport, cộng đồng và các chức năng AI. Giai đoạn 3 dành cho việc ổn định hệ thống, kiểm thử hồi quy, đo đạc, hoàn thiện giao diện và viết báo cáo. Ở mỗi giai đoạn, nhóm viết đặc tả và tiêu chí nghiệm thu (acceptance criteria) trước, sau đó hiện thực và viết kiểm thử tương ứng. Mọi quyết định nghiệp vụ quan trọng, như mức phí, chính sách hoàn tiền hay quy tắc chốt kết quả, được ghi vào một nhật ký quyết định để các tài liệu và mã nguồn luôn thống nhất. Mã nguồn được quản lý bằng Git trong một monorepo, triển khai tự động lên Railway (backend) và Vercel (frontend).

## Kết quả đạt được và bố cục khóa luận

### Kết quả đạt được

- Một nền tảng web gồm Web App và năm microservice phía sau một API Gateway, đã triển khai trên Railway và Vercel.
- Luồng đặt sân, thanh toán VietQR và ví, hoàn tiền, tranh chấp giao dịch, rút tiền và đối soát SePay chạy trọn vẹn.
- Luồng kèo đấu có ký quỹ, khai kết quả bằng ảnh có AI đọc tỉ số, tranh chấp hai tầng có AI hỗ trợ phán quyết tạm.
- Bộ kiểm thử tự động gồm 164 tệp và 993 ca kiểm thử, tất cả đều đạt; đợt kiểm thử hệ thống theo màn hình gồm 49 ca, tất cả đều đạt sau khi sửa 5 lỗi giao diện phát hiện ở lần chạy đầu, không có lỗi nào làm sai tiền.
- Số liệu đo độ chính xác của AI: chính sách xếp mức tin cậy giảm số ảnh đọc sai được tự chốt từ 18 xuống 9 trên 130 ảnh thật từ 39 trận; phán quyết có RAG công bố đúng 13/16 ca rõ ràng so với 3/16 khi không có RAG.

### Bố cục khóa luận

Ngoài phần mở đầu, tài liệu tham khảo và phụ lục, khóa luận gồm tám chương:

- **Chương 1 – Giới thiệu:** bối cảnh, khảo sát nhu cầu người chơi, các nền tảng hiện có, mục tiêu, phạm vi và phương pháp.
- **Chương 2 – Cơ sở lý thuyết:** các kiến thức nền tảng về kiến trúc, dữ liệu, thanh toán, xếp hạng, AI, mô hình hóa và kiểm thử được sử dụng.
- **Chương 3 – Phân tích yêu cầu:** quy trình nghiệp vụ, mô hình chức năng, tác nhân, use case và đặc tả chi tiết các use case chính.
- **Chương 4 – Thiết kế hệ thống:** kiến trúc tổng thể, luồng xử lý các use case chính, thiết kế cơ sở dữ liệu, API và màn hình.
- **Chương 5 – Giải pháp công nghệ:** AI trong xác nhận kết quả trận kèm kết quả đo, đánh giá trình độ, toàn vẹn tiền và dữ liệu, thời gian thực.
- **Chương 6 – Hiện thực và triển khai:** công nghệ, tổ chức mã nguồn, môi trường triển khai và giao diện của hệ thống.
- **Chương 7 – Đánh giá và thảo luận:** kiểm thử tự động, kiểm thử hệ thống theo màn hình, đo đạc kiến trúc, đối chiếu mục tiêu, ưu điểm và hạn chế.
- **Chương 8 – Kết luận và hướng phát triển:** tổng kết kết quả, bài học kinh nghiệm và hướng phát triển.
