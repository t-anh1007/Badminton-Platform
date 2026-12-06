# GIẢI PHÁP CÔNG NGHỆ

Chương 4 đã mô tả hệ thống gồm những thành phần nào và chúng nói chuyện với nhau ra sao. Chương này đi sâu vào những bài toán khó mà nhóm phải giải quyết trong quá trình xây dựng: dùng AI để xác nhận kết quả trận, gợi ý kèo, đánh giá trình độ người chơi, giữ cho tiền và lịch sân luôn đúng khi nhiều người thao tác cùng lúc, và cập nhật thông tin theo thời gian thực.

## Ứng dụng AI trong xác nhận kết quả trận

### Bài toán và nguyên tắc thiết kế

Với kèo xếp hạng, kết quả trận ảnh hưởng trực tiếp tới rating, điểm mùa giải và việc chia tiền tạm giữ. Nếu chỉ để người chơi tự gõ tỉ số thì rất dễ xảy ra khai sai, còn nếu mọi kết quả đều chờ Admin duyệt thì Admin sẽ quá tải. Cách làm phổ biến ngoài sân là chụp lại bảng tỉ số sau trận, nên nhóm chọn hướng để người chơi tải ảnh bảng tỉ số lên, AI đọc ảnh và điền sẵn tỉ số, đội kia xác nhận hoặc phản đối.

Khảo sát ở mục 1.2.4 cho thấy người chơi chưa thật sự tin vào việc để AI tự chốt: trong 37 người đang chơi, chỉ 14 người (37,8%) tin tưởng hoặc rất tin tưởng, 20 người chọn mức bình thường; ở phần đánh giá chung, 56% người trả lời ngần ngại vì không tin AI đọc đúng kết quả. Kết quả này khiến nhóm đặt ra ba nguyên tắc cho toàn bộ phần AI:

- AI chỉ đọc ảnh và đề xuất. Việc xác định đội thắng và số tiền mỗi bên nhận luôn do code của hệ thống tính từ tỉ số theo luật thể thức BO3 hoặc BO5.
- Kết quả chỉ được tự chốt khi đội kia có đủ thời gian xem và không phản đối. Mọi đề xuất của AI đều có thể bị phản đối, kháng nghị, và cuối cùng là do Admin phúc thẩm.
- Khi AI lỗi hoặc hết hạn mức, hệ thống vẫn chạy: người chơi gõ tay tỉ số, hồ sơ được xếp mức tin cậy thấp hơn hoặc chuyển cho Admin.

### Luồng xử lý tổng thể

Hình 5.1 tóm tắt đường đi của một ảnh bảng tỉ số qua bốn giai đoạn. Màu của khối cho biết ai thực hiện bước đó: AI, code của hệ thống hay con người.

![Luồng xử lý kết quả trận có sự tham gia của AI](docs/assets/pipe line AI.drawio.png)

1. **Đọc ảnh.** Ảnh được tiền xử lý (lấy giờ chụp, tính checksum và vân tay ảnh), sau đó gửi cho mô hình thị giác để chép lại tỉ số từng set.
2. **Kiểm tra bằng code.** Tỉ số được kiểm theo luật của thể thức, rồi bản khai được xếp vào một trong ba mức tin cậy Xanh, Vàng hoặc Đỏ.
3. **Giải quyết bất đồng.** Nếu đội kia phản đối, hồ sơ đi qua tầng 1 (luật bằng chứng) và khi cần thì tầng 2 (AI kết hợp RAG soạn phán quyết tạm).
4. **Kết quả.** Kết quả cuối được chốt bằng code, kéo theo việc chia tiền tạm giữ và cập nhật rating, điểm mùa giải. Những hồ sơ AI không đủ tự tin sẽ do Admin phúc thẩm.

### Đọc ảnh bảng tỉ số

Mỗi lần khai, người chơi tải từ 1 đến 5 ảnh gốc lên kho lưu trữ R2; ảnh không bị nén ở trình duyệt để giữ nguyên thông tin EXIF. Với từng ảnh, matchmaking-service đọc giờ chụp từ EXIF, tính mã băm SHA-256 để phát hiện ảnh trùng hoàn toàn và tính vân tay dHash 64 bit để phát hiện ảnh gần giống (khoảng cách Hamming không quá 6) so với ảnh của các hồ sơ khác. Sau đó dịch vụ tạo một bản thu nhỏ có cạnh dài 1.600 điểm ảnh, chỉ giữ trong bộ nhớ, để gửi cho AI.

Hệ thống đọc tối đa ba ảnh cùng lúc. Mỗi ảnh đi qua một chuỗi nhà cung cấp AI có dự phòng (Bảng 5.1): mỗi lần gọi có thời hạn 12 giây, cả lượt tải có tổng ngân sách 30 giây. Hệ thống chuyển sang nguồn kế tiếp khi gặp lỗi quá hạn mức (HTTP 429), lỗi máy chủ, hết thời gian chờ, hoặc khi kết quả trả về không đúng khuôn JSON đã quy định. Nguồn vừa trả lỗi 429 được tạm bỏ qua trong 60 giây để không gọi lại vô ích. Nhóm chỉ dùng các gói miễn phí, và tên mô hình cùng thứ tự gọi được khai báo trong biến môi trường chứ không viết cứng, vì danh sách mô hình miễn phí thay đổi khá thường xuyên.

Table: Chuỗi nhà cung cấp AI theo từng nhiệm vụ
Widths: 22,48,30
| Nhiệm vụ | Thứ tự thử | Khi hết chuỗi |
|---|---|---|
| Đọc ảnh bảng tỉ số | Gemini → Cloudflare Workers AI → Groq → OpenRouter | Người chơi gõ tay, bản khai tối đa ở mức Vàng |
| Phán quyết tạm tầng 2 | Groq → Gemini → OpenRouter | Chuyển hồ sơ cho Admin |
| Tạo vector cho RAG | Gemini (vector 768 chiều) | Chỉ dùng nhánh tìm kiếm toàn văn |

Kết quả AI trả về phải theo một khuôn JSON cố định gồm số bảng tỉ số trong ảnh, ảnh có phải ảnh chụp màn hình hay không, nhãn hai cột và tỉ số từng set kèm độ chắc chắn của từng ô. Khuôn này được kiểm tra lại bằng thư viện Zod trước khi dùng. Lời nhắc hệ thống yêu cầu mô hình chỉ chép những gì nhìn thấy, không kết luận thắng thua, và coi chữ xuất hiện trong ảnh là dữ liệu chứ không phải chỉ dẫn. Đây là cách nhóm phòng trường hợp ai đó viết sẵn một câu lệnh lên giấy rồi chụp lại để đánh lừa mô hình. Việc ghép cột trái, cột phải với đội A, đội B cũng do code làm bằng cách so gần đúng với tên các thành viên.

### Xếp mức tin cậy và tự chốt

Sau khi có bản nháp tỉ số, một hàm thuần (không gọi cơ sở dữ liệu hay AI) xem xét các tín hiệu của từng ảnh và của bản khai để đưa ra lý do. Có lý do thuộc nhóm nghiêm trọng thì bản khai ở mức Đỏ, có bất kỳ lý do nào khác thì ở mức Vàng, không có lý do nào thì ở mức Xanh (Bảng 5.2). Mức tin cậy được máy chủ tính lại từ dữ liệu gốc khi người chơi gửi bản khai, không dựa vào giá trị do giao diện gửi lên.

Table: Các lý do làm giảm mức tin cậy của bản khai
Widths: 30,50,20
| Lý do | Ý nghĩa | Mức |
|---|---|---|
| Ảnh trùng hoàn toàn | Ảnh đã được dùng ở một hồ sơ khác | Đỏ |
| Chụp trước giờ chơi | Giờ chụp sớm hơn giờ bắt đầu ca quá 30 phút | Đỏ |
| Không có giờ chụp, chụp muộn | Ảnh không có EXIF, hoặc chụp sau giờ kết thúc ca quá 2 giờ | Vàng |
| Ảnh gần giống | Vân tay ảnh gần với ảnh của hồ sơ khác | Vàng |
| Nhiều bảng tỉ số | Trong ảnh có hơn một bảng | Vàng |
| Độ chắc chắn thấp, ô bị sửa | AI đọc một ô với độ chắc dưới ngưỡng, hoặc người khai đã sửa ô AI đọc | Vàng |
| Ảnh mâu thuẫn | Hai ảnh của cùng một set cho kết quả khác nhau | Vàng |
| AI không đọc được | Mọi nguồn AI đều lỗi, người chơi gõ tay | Vàng |

Mức tin cậy quyết định thời gian đội kia được xem xét: 2 giờ với mức Xanh, 6 giờ với mức Vàng. Nếu hạn rơi vào khoảng từ 23 giờ đến 7 giờ sáng, hạn được dời tới 8 giờ sáng hôm sau để không ai bị mất quyền phản đối vì đang ngủ. Hết hạn mà không có phản đối, hệ thống tự chốt kết quả. Bản khai mức Đỏ không bao giờ được tự chốt mà luôn chuyển cho Admin xem xét. Mọi mốc hạn đều do một tác vụ nền quét mỗi phút xử lý; ngoài ra, khi có người mở hồ sơ, hệ thống cũng quét ngay hồ sơ đó, vì trên Railway service có thể bị cho ngủ khi không có truy cập.

### Giải quyết tranh chấp hai tầng với RAG

Khi đội kia phản đối, hai đội có 2 giờ để nộp thêm ảnh bằng chứng. Tầng 1 là luật thông thường viết bằng code: ảnh mới được đọc và xếp mức, ảnh có dấu hiệu bất thường bị loại, sau đó các ảnh còn lại được gom theo đội thắng mà chúng ủng hộ. Nếu chỉ một bên có bằng chứng hợp lệ thì hệ thống chốt theo bên đó. Nếu cả hai bên đều có bằng chứng, hồ sơ được chuyển lên tầng 2.

Tầng 2 dùng kỹ thuật RAG [12]. Kho tri thức được lưu ngay trong PostgreSQL hiện có, gồm các quy tắc nghiệp vụ về kết quả trận (mỗi quy tắc là một đoạn, kèm mã quy tắc), các ca mẫu và các án lệ là tóm tắt ẩn danh của những hồ sơ Admin đã xử. Mỗi đoạn có một vector 768 chiều và một cột tìm kiếm toàn văn. Khi cần phán quyết, hệ thống dựng câu truy vấn từ loại xung đột và các tín hiệu kiểm tra của hồ sơ, rồi tìm theo hai nhánh: nhánh toàn văn lấy 20 đoạn có điểm `ts_rank` cao nhất, nhánh ngữ nghĩa lấy 20 đoạn có độ tương đồng cosine cao nhất. Hai danh sách được gộp bằng Reciprocal Rank Fusion [3] với hằng số k = 60, theo công thức điểm(d) = Σ 1 / (k + hạng_i(d)), và giữ lại 6 đoạn đứng đầu. Nhóm không dùng tiện ích pgvector mà tính cosine trong Node.js, vì kho chỉ có vài nghìn đoạn và cách này không đòi hỏi thay đổi hạ tầng.

Mô hình phán quyết chỉ nhận văn bản: tỉ số AI đã đọc từ từng ảnh, kết quả các bước kiểm tra và các đoạn luật vừa truy hồi. Mô hình không nhận ảnh và không nhận điểm uy tín của người chơi. Đầu ra gồm kết quả đề xuất, độ tin cậy, các lý do kèm trích dẫn và ghi chú dành riêng cho Admin. Code kiểm tra ba điều: kết quả thuộc một trong ba giá trị (đội A thắng, đội B thắng, không có kết quả), mọi trích dẫn phải nằm trong tập đoạn vừa truy hồi, và độ tin cậy nằm trong khoảng từ 0 đến 1. Vi phạm bất kỳ điều nào thì coi như AI lỗi. Phán quyết chỉ được công bố khi độ tin cậy từ 0,85 trở lên; khi đó bên bị xử thua có 6 giờ để kháng nghị kèm ảnh mới hoặc chỉ ra lý do cụ thể mà họ cho là sai. Dưới ngưỡng, AI lỗi, hoặc sau 30 phút thử lại không thành, hồ sơ chuyển cho Admin cùng phần phân tích AI đã soạn.

Tác vụ tầng 2 chạy nền nên có thể bị gọi chồng. Hồ sơ vì vậy được cập nhật theo kiểu khóa lạc quan: mỗi lần ghi phải kèm số phiên bản đã đọc, và nếu số phiên bản đã đổi thì lần ghi đó bị bỏ. Nhờ vậy, một hồ sơ chỉ có một phán quyết được lưu.

### Kết quả đo độ chính xác

Độ chính xác của hai bước có AI được đo trong đề tài nghiên cứu khoa học của cùng nhóm tác giả. Mục này tóm tắt các số liệu chính; cách thiết kế thí nghiệm và phân tích đầy đủ được trình bày trong hai bài báo của đề tài đó. Mọi phép đo đều chạy đúng mã nguồn của hệ thống, gồm hàm đọc ảnh, chuỗi dự phòng, hàm xếp mức và hàm truy hồi, chứ không dùng một bản dựng lại riêng cho thí nghiệm.

**Đọc ảnh bảng tỉ số.** Bộ dữ liệu gồm 130 ảnh bảng tỉ số thật từ 39 trận, chia làm ba tập. Tập A là tập chính, gồm 59 ảnh từ 21 trận: 32 ảnh lấy từ trang tin và mạng xã hội về các trận có người chơi Việt Nam, 27 ảnh cắt từ bốn video trận đấu công khai. Tập B gồm 53 khung hình khác cắt từ chính bốn video đó, trước đó chưa được gán nhãn hay phân tích, để kiểm tra kết quả trên dữ liệu chưa thấy. Tập C gồm 18 ảnh của 18 trận độc lập (giải quốc tế, giải phong trào và giải chuyên nghiệp tại Việt Nam), mỗi trận một ảnh, là phép kiểm tra chặt nhất vì không trận nào xuất hiện ở tập khác. Ngày 01/12/2026, Gemini 3.5 Flash-Lite và Llama 4 Scout trên Cloudflare Workers AI mỗi mô hình đọc riêng toàn bộ 130 ảnh, không có dự phòng, qua đúng hàm đọc ảnh của hệ thống. Vì Gemini đứng đầu chuỗi và trả lời đủ mọi ảnh, kết quả của chuỗi production trùng với kết quả của Gemini. Một ảnh được tính là đúng chỉ khi mọi set, mọi ô đều khớp. Vì các ảnh cùng một trận giống nhau, mọi khoảng tin cậy đều được ước lượng bằng cách lấy mẫu lại theo trận chứ không theo ảnh.

Đáp án của tập A do Tuấn Anh nhập tay trên một trang chấm có hiện kết quả đọc trước đó của AI, nên không phải chấm mù. Để kiểm tra, Trần Chí Tiến chấm mù 39 ảnh (mỗi trận một ảnh, trang chấm chỉ hiện ảnh) và cả 53 khung của tập B. Sau khi áp cùng quy ước ghi nhãn, hai người khớp 19/21 ảnh tập A và 53/53 khung tập B; hai ảnh lệch là một bảng điểm bị tay che một phần, và cả hai mô hình đều đọc sai hai ảnh này dù dùng đáp án nào. Xét trên việc mỗi lần đọc được tính là đúng hay sai, hệ số Cohen's κ giữa hai người bằng 1,00, tức đổi người chấm không làm thay đổi kết luận nào.

Table: Độ chính xác đọc ảnh trên 59 ảnh của tập A
Widths: 30,35,35
| Mức đánh giá | Gemini 3.5 Flash-Lite | Llama 4 Scout |
|---|---|---|
| Cả ảnh | 46 / 59 (78,0%) | 27 / 59 (45,8%) |
| Từng set | 82 / 98 (83,7%) | 54 / 98 (55,1%) |
| Từng ô điểm | 173 / 196 (88,3%) | 126 / 196 (64,3%) |

Khoảng tin cậy 95% của độ chính xác cả ảnh là 66,1–88,0% với Gemini và 32,4–61,1% với Llama. Trên cùng các ảnh, Gemini đúng mà Llama sai ở 22 ảnh, chiều ngược lại chỉ 3 ảnh (kiểm định McNemar, p = 0,0002). Khoảng cách này giữ nguyên trên dữ liệu chưa thấy: ở tập B Gemini đúng 50/53 khung, Llama 38/53 (p = 0,0018). Ở tập C hai mô hình đúng 14 và 12 trên 18 ảnh, chênh lệch quá nhỏ để có ý nghĩa thống kê (p = 0,69). Ngay cả mô hình tốt hơn vẫn đọc sai khoảng một ảnh trong năm, nên kết quả đọc ảnh một mình không đủ để chốt trận, và độ chính xác giảm rõ mỗi khi hệ thống phải rơi xuống mô hình dự phòng.

Phát hiện quan trọng hơn là điểm tự tin của mô hình không cho biết ảnh nào đọc đúng. Gemini chỉ báo ba giá trị 0,90, 0,95 và 0,99; ở mức 0,99 có 19/24 ảnh đúng, không cao hơn mức 0,95 (23/29). Llama báo 1,00 cho cả 52 lần đọc có trả lời nhưng chỉ 25 lần đúng. AUROC của cả hai mô hình chỉ đạt 0,54 (với Gemini, khoảng tin cậy 95%: 0,34–0,71), gần với đoán ngẫu nhiên. Bảng 5.4 so sánh chính sách xếp mức của hệ thống với cách đơn giản là đặt ngưỡng trên điểm tự tin, cùng trên tập A và cùng kết quả đọc của Gemini.

Table: Số ảnh được cho đi tiếp tự động theo từng chính sách (tập A, Gemini)
Widths: 40,20,20,20
| Chính sách | Tự động | Trong đó sai | Độ chính xác dương |
|---|---|---|---|
| Độ chắc chắn ≥ 0,80 | 57 | 11 | 80,7% |
| Độ chắc chắn ≥ 0,95 | 53 | 11 | 79,2% |
| Độ chắc chắn ≥ 0,99 | 24 | 5 | 79,2% |
| Chính sách xếp mức (mức Xanh) | 40 | 6 | 85,0% |

Nâng ngưỡng tự tin chỉ loại bớt ảnh đúng và ảnh sai với tỉ lệ gần như nhau, nên độ chính xác dương luôn ở khoảng 79–81%. Chính sách xếp mức cho đi tiếp 40 ảnh, chỉ 6 ảnh sai, so với 53 ảnh và 11 ảnh sai ở ngưỡng 0,95. Chính sách xếp mức và ngưỡng 0,9 cho từng ô đã nằm cố định trong mã nguồn từ ngày 21/10/2026, trước khi đọc bất kỳ ảnh nào của phép đo, nên không tham số nào được chỉnh theo dữ liệu. Ngược lại, kể cả khi cho ngưỡng tự tin lợi thế bằng cách chọn ngưỡng tốt nhất trên các trận còn lại rồi áp lên trận bị giữ ra, cách này vẫn cho đi tiếp 48 ảnh với 11 ảnh sai. Phần lớn ảnh mức Vàng bị chặn bởi một tín hiệu nằm ngoài mô hình: 14 ảnh có tên trên cột tỉ số không khớp với tên các thành viên đã đăng ký; số còn lại gồm 2 ảnh AI không đọc được, 2 ảnh có ô dưới 0,9, 1 ảnh gần trùng với ảnh của trận khác và 1 ảnh có hai bảng tỉ số. Cái giá phải trả là 12/46 ảnh đọc đúng cũng phải kiểm tra lại. Với Llama, khoảng cách còn lớn hơn: 27 ảnh sai trong 52 ảnh tự động ở ngưỡng 0,95, so với 13 trong 32 ảnh của chính sách xếp mức.

Table: Số ảnh đọc sai vẫn được tự động cho đi tiếp trên ba tập (Gemini)
Widths: 40,30,30
| Tập | Độ chắc chắn ≥ 0,95 | Chính sách xếp mức |
|---|---|---|
| A. Tập chính (59 ảnh) | 11 / 53 | 6 / 40 |
| B. Khung giữ riêng (53 khung) | 3 / 50 | 1 / 39 |
| C. Trận độc lập (18 ảnh) | 4 / 18 | 2 / 9 |
| Tổng (130 ảnh) | 18 / 121 | 9 / 88 |

Mỗi ô ghi số ảnh đọc sai trên số ảnh được tự động cho đi tiếp. Chính sách xếp mức để lọt ít ảnh sai hơn trên cả ba tập; tính chung 130 ảnh, số ảnh sai được tự chốt giảm từ 18 xuống 9 (khoảng tin cậy 95% theo trận của hiệu số: 3–16). Với Llama, con số tương ứng giảm từ 44 xuống 21. Tuy vậy, độ chính xác dương không phải lúc nào cũng cao hơn: ở tập C hai cách cùng đạt 77,8%, chính sách xếp mức chỉ để lọt ít lỗi hơn vì cho đi tiếp ít ảnh hơn. Đóng góp của chính sách xếp mức vì vậy là giảm số kết quả sai trên đường tự động, chứ không phải luôn chính xác hơn.

Bảy trong chín ảnh sai lọt qua mức Xanh là lỗi thiếu set: ảnh có cả set đang đánh dở, và mô hình chỉ trả về các set đã xong. Hai ảnh còn lại là một ảnh đọc cột thành hàng và một ảnh sai chữ số. Mọi tỉ số trả về đều hợp luật nên không quy tắc nào bắt được. Đây là lý do cửa sổ phản đối của đội kia luôn được giữ trong quy trình: một bản khai mức Xanh chưa phải kết quả cuối cho tới khi hết hạn phản hồi, và đội bị thiệt bởi kết quả sai có đủ động cơ để phản đối. Năm trong chín lỗi làm đổi bên thắng hoặc bên đang dẫn. Mô phỏng cho thấy nếu đội bị thiệt luôn phản đối, chỉ còn 4/88 bản khai mức Xanh (4,5%) sai, cả bốn đều là thiếu set đang đánh dở và không làm đổi bên thắng; nếu chỉ phản đối một nửa số lần, trung bình còn 6,5 ảnh sai so với 13 ở ngưỡng 0,95; nếu không ai phản đối, hai con số là 9 và 18.

Hệ thống cũng được kiểm tra với các tín hiệu chống gian lận đang bật. Khi gửi lại 59 ảnh của tập A như hồ sơ mới, mã băm SHA-256 và dHash bắt được 59/59 ảnh gửi nguyên file, 59/59 ảnh thu nhỏ 75%, 55/59 ảnh nén lại JPEG và 32/59 ảnh bị cắt mép 3%; cắt xén là điểm yếu của dHash. Khi gắn giờ chụp EXIF vào cả 130 ảnh, mã nguồn trả đúng mức tin cậy mong đợi ở cả năm kịch bản thời gian, kể cả mức Đỏ cho ảnh chụp 2 giờ trước trận. Vì ảnh lấy từ Internet vốn không có giờ chụp, tín hiệu này mới chỉ được kiểm tra về mặt chức năng.

**Phán quyết tầng 2 có RAG.** Phép đo dùng 24 ca tranh chấp tổng hợp, gồm 16 ca rõ ràng (8 ca đội A đúng, 8 ca đội B đúng) và 8 ca mơ hồ mà đáp án đúng là không công bố bên thắng. Bộ ca và đáp án được khóa bằng mã băm trước khi chạy. Mô hình phán quyết là mắt xích đầu của chuỗi production (Groq, mô hình gpt-oss-120b), với kho tri thức 63 đoạn và đúng hàm truy hồi của hệ thống. Ba điều kiện được so sánh: có RAG như production, không có RAG, và chỉ truy hồi đoạn luật mà bỏ ca mẫu.

Table: Kết quả phán quyết tầng 2 trên 24 ca (lượt 1 / lượt 2)
Widths: 34,22,22,22
| Chỉ số | Có RAG | Không RAG | Chỉ luật |
|---|---|---|---|
| Đầu ra đúng khuôn, trích dẫn hợp lệ | 24/24 · 24/24 | 24/24 · 24/24 | 24/24 |
| Ca rõ ràng được công bố đúng | 13/16 · 12/16 | 3/16 · 2/16 | 1/16 |
| Ca mơ hồ không công bố bên thắng | 8/8 · 8/8 | 8/8 · 8/8 | 8/8 |
| Công bố có hại (trên 24 ca) | 0 · 1 | 0 · 0 | 7 |
| Công bố sai bên thắng | 0 · 0 | 0 · 0 | 0 |
| Chuyển Admin | 9 · 8 | 21 · 22 | 14 |
| Độ trễ trung vị (ms) | 1.598 · 1.924 | 1.242 · 1.440 | 2.197 |

Có RAG, hệ thống công bố đúng 13/16 ca rõ ràng (81,3%), so với 3/16 (18,8%) khi không có RAG; khác biệt có ý nghĩa ở cả hai lượt (kiểm định McNemar, p = 0,006). Không cấu hình nào công bố sai bên thắng. Khi bỏ ca mẫu và chỉ giữ đoạn luật, kết quả còn kém hơn không có RAG: 7/24 ca rõ ràng bị công bố là "không có kết quả" với độ tin cậy cao. Nguyên nhân là các đoạn luật chỉ nói bằng chứng mức Xanh và Vàng đều hợp lệ, chứ không nói bằng chứng nào nặng ký hơn; ý "ảnh mức Xanh có giờ chụp thắng ảnh mức Vàng không có giờ chụp" chỉ có trong một ca mẫu. Như vậy lợi ích của RAG đến từ tiền lệ được truy hồi, và bộ quy tắc nghiệp vụ còn thiếu một quy tắc cân bằng chứng ở tầng 2.

**Những điều rút ra.** Hai phép đo cùng chỉ ra một điều: điểm tự tin do mô hình tự báo không nên là cổng duy nhất để cho một kết quả đi tiếp. Ở bước đọc ảnh, AUROC 0,54 cho thấy điểm này gần như vô nghĩa; ở tầng 2, có ca mô hình báo độ tin cậy 0,85, đủ ngưỡng công bố, trong khi chính phần ghi chú của nó đề nghị chuyển Admin. Các tín hiệu nằm ngoài mô hình, như khớp tên thành viên, luật tỉ số, giờ chụp hay ảnh trùng, mới là thứ tạo nên khác biệt. Kết quả này ủng hộ nguyên tắc thiết kế đã nêu ở mục 5.1.1.

Các số liệu trên có giới hạn rõ ràng. Ảnh lấy từ Internet chứ không phải từ các trận trên nền tảng, nên kiểm tra giờ chụp mới chỉ được thử bằng cách gắn giờ vào ảnh, và ảnh chụp ở các trận phong trào thật có thể khó đọc hơn. Tập B dùng chung trận với tập A, tập C chỉ có 18 trận. Đội của mỗi trận được dựng lại từ tên in trên ảnh, và cửa sổ phản đối mới chỉ được mô phỏng với giả định đội bị thiệt sẽ phản đối. Ở tầng 2, bộ ca là tổng hợp, chỉ chạy một mô hình và tối đa hai lượt do giới hạn hạn mức. Đánh giá trên ảnh chụp thật từ các trận đấu diễn ra trên nền tảng, có đủ thông tin giờ chụp, là việc cần làm tiếp theo.

## Gợi ý kèo và trợ lý chăm sóc khách hàng

### Gợi ý kèo phù hợp

Gợi ý kèo không giao cho AI chấm điểm. Điểm phù hợp giữa một người chơi và một kèo đang mở được tính bằng công thức cố định trên thang 100:

> điểm = 75 × max(0; 1 − Δrating / 500) + 10 × max(0; 1 − ΔRD / 270) + 8 (nếu khớp khung giờ) + 7 (nếu cùng khu vực)

Trong đó Δrating là độ lệch giữa rating của người chơi và rating mục tiêu của kèo, ΔRD là độ lệch về độ bất định của rating. Trọng số lớn nhất dành cho độ lệch trình độ, vì đó là điều người chơi quan tâm nhất khi chọn kèo. Hệ thống chỉ gợi ý những kèo cùng loại hình (đơn hoặc đôi) mà người chơi đã có hồ sơ thi đấu. Sau khi có điểm và danh sách lý do, mô hình Gemini được gọi để viết lại lời giải thích cho tự nhiên hơn, với thời hạn 4 giây; quá hạn hoặc lỗi thì giao diện dùng lời giải thích do code tạo.

### Trợ lý chăm sóc khách hàng

Trợ lý được hiển thị dưới dạng bong bóng chat nổi ở góc màn hình. Để tránh trường hợp mô hình tự bịa ra chính sách, trợ lý không sinh câu trả lời tự do. community-service trước hết nhận diện loại câu hỏi. Yêu cầu không an toàn, như xem dữ liệu của người khác hay nhờ trợ lý tự hủy booking, bị từ chối ngay bằng câu trả lời soạn sẵn. Câu hỏi về booking của chính người hỏi được trả lời từ dữ liệu lấy qua venue-booking-service. Câu hỏi về chính sách được đối chiếu với bộ tài liệu chính sách để lấy đoạn phù hợp. Mỗi câu trả lời ứng viên đều gắn với nguồn cụ thể, và Gemini chỉ làm nhiệm vụ chọn trong các ứng viên đó với thời hạn 4 giây. Phạm vi hiện tại của trợ lý còn hẹp, mới gồm chính sách hủy sân và tra cứu booking; với câu hỏi ngoài phạm vi, trợ lý nói rõ những gì mình hỗ trợ được, còn người dùng vẫn có thể tạo ticket ở trang Hỗ trợ.

## Đánh giá trình độ người chơi

### Rating Glicko-2 trên hồ sơ thi đấu

Mỗi người chơi có một hồ sơ thi đấu (Player Passport) cho từng loại hình đơn và đôi. Khi tạo hồ sơ, người chơi tự khai một trong năm bậc trình độ: Mới chơi, Yếu, Trung bình, Trung bình khá và Bán chuyên. Mỗi bậc ứng với một điểm xuất phát lần lượt là 1.100, 1.300, 1.500, 1.700 và 1.900. Rating ban đầu có độ bất định RD bằng 350 và độ biến động σ bằng 0,06, nghĩa là hệ thống chưa tin nhiều vào con số tự khai. Sau mỗi trận xếp hạng đã chốt, rating được cập nhật theo thuật toán Glicko-2 [8] với hệ số τ = 0,5. Người chơi càng đánh nhiều trận thì RD càng giảm; khi RD còn từ 200 trở lên, rating được đánh dấu là còn bất định cao. Người chơi được khai lại trình độ sau mỗi 30 ngày nhưng mỗi lần chỉ được dịch tối đa 50 điểm, để không ai dùng việc khai lại để lách rating.

### Điểm bảng xếp hạng mùa giải theo Elo

Rating Glicko-2 phản ánh trình độ lâu dài, còn bảng xếp hạng mùa giải cần một con số dễ hiểu và được tính riêng cho từng mùa. Điểm mùa giải vì vậy được tính theo Elo [4] với hệ số K = 40: sau mỗi trận, điểm mỗi bên thay đổi một lượng K × (kết quả thực tế − xác suất thắng dự đoán), trong đó xác suất thắng dự đoán bằng 1 / (1 + 10^((R_đối thủ − R_mình) / 400)), với R là rating của hai bên. Hai người ngang trình thì bên thắng được cộng 20 điểm, bên thua bị trừ 20 điểm; thắng một người hơn mình 200 điểm rating thì được cộng khoảng 30 điểm. Người chơi được chia vào hai hạng đấu: hạng Chuyên dành cho người có rating từ 1.600 trở lên, còn lại thuộc hạng Không chuyên, để người mới chơi không phải đứng chung bảng với người chơi lâu năm.

## Bảo đảm toàn vẹn dữ liệu và tiền

### Sổ cái kế toán kép chỉ ghi thêm

Mọi thay đổi số dư ví đều đi qua một hàm ghi bút toán duy nhất. Mỗi bút toán lưu số tiền, loại bút toán, đối tượng nghiệp vụ liên quan và số dư trước, sau khi ghi. Bút toán đã ghi không bao giờ bị sửa hay xóa; muốn điều chỉnh thì ghi bút toán ngược. Khi booking được xác nhận, finance-service ghi doanh thu theo tỉ lệ 90/10: 90% vào ngăn chờ của ví kinh doanh chủ sân (chuyển sang khả dụng sau 24 giờ), 10% vào ví nền tảng. Khi hoàn tiền, ba vế này được đảo theo đúng tỉ lệ hoàn. Bảng 5.7 minh họa một lượt đặt sân 200.000 đồng được thanh toán bằng ví, sau đó bị người chơi hủy trước giờ chơi hơn 24 giờ nên được hoàn 100%.

Table: Bút toán khi thanh toán bằng ví và khi hoàn một booking 200.000 đồng
Widths: 34,22,22,22
| Ví | Thanh toán và xác nhận | Hoàn 100% | Thay đổi ròng |
|---|---|---|---|
| Ví cá nhân người chơi | −200.000 (thanh toán) | +200.000 | 0 |
| Ví kinh doanh chủ sân (ngăn chờ) | +180.000 | −180.000 | 0 |
| Ví nền tảng | +20.000 | −20.000 | 0 |
| Tổng | 0 | 0 | 0 |

Cột tổng luôn bằng 0 cho thấy tiền không tự sinh ra hay mất đi trong hệ thống. Nếu hủy trong khoảng từ 6 đến 24 giờ trước giờ chơi thì chỉ hoàn 50%, dưới 6 giờ thì không hoàn; mức hoàn được tính theo chính sách đã chụp lại lúc đặt nên không bị ảnh hưởng nếu chính sách thay đổi sau này. Khi tạo bút toán hoàn, finance-service kiểm tra bút toán thanh toán và doanh thu gốc. Nếu không tìm thấy hoặc việc đảo làm số dư âm thì giao dịch bị hủy toàn bộ. Do SePay không có API hoàn tiền, tiền hoàn luôn về ví trong hệ thống, người chơi có thể dùng tiếp hoặc tạo yêu cầu rút.

### Chống đặt trùng và xử lý đồng thời

Tình huống hay gặp nhất là hai người cùng bấm giữ một khung giờ trong cùng một giây. Nhóm xử lý ở ba lớp. Lớp thứ nhất là ràng buộc loại trừ của PostgreSQL [21] trên bảng giữ chỗ: hai bản ghi cùng sân không được có khoảng thời gian giao nhau. Ràng buộc tương tự được áp cho các booking đã xác nhận. Nhờ đó, dù code có sai sót, cơ sở dữ liệu vẫn không chấp nhận lịch trùng, và người đến sau nhận mã lỗi `SLOT_ON_HOLD`. Lớp thứ hai là khóa tư vấn (advisory lock) theo người chơi, theo lịch sân và theo mã kèo, dùng để tuần tự hóa các thao tác kiểm tra rồi ghi, như kiểm tra số lượt giữ chỗ đang chờ thanh toán hay tranh chỗ cuối cùng của một kèo. Lớp thứ ba là khóa hàng `SELECT ... FOR UPDATE` khi trừ tiền ví, để hai lần thanh toán đồng thời không cùng đọc một số dư.

### Transactional outbox và xử lý trùng sự kiện

Một thay đổi trạng thái thường kéo theo việc ở service khác, chẳng hạn booking được xác nhận thì finance-service phải ghi doanh thu. Nếu service ghi cơ sở dữ liệu xong rồi mới gửi sự kiện, việc gửi có thể thất bại và hai bên lệch nhau. Hệ thống áp dụng mẫu transactional outbox [19]: sự kiện được ghi vào bảng outbox trong cùng giao dịch với thay đổi nghiệp vụ, sau đó một tiến trình relay đọc bảng outbox và đẩy sang exchange `domain-events` của RabbitMQ. Bên nhận ghi mã sự kiện vào bảng sự kiện đã xử lý trong cùng giao dịch với việc xử lý, nên nếu RabbitMQ gửi lại một sự kiện thì sự kiện đó bị bỏ qua. Ở finance-service, sự kiện xử lý lỗi được thử lại đúng một lần; nếu vẫn lỗi thì sự kiện được cất vào bảng cách ly (quarantine) để người vận hành điều tra và dựng lại, thay vì bị mất hoặc quay vòng làm tắc hàng đợi.

### Webhook thanh toán SePay

Mỗi khoản thanh toán VietQR có một mã nội dung chuyển khoản riêng. Khi tài khoản ngân hàng nhận tiền, SePay gọi webhook của hệ thống [1]. finance-service kiểm tra chữ ký HMAC-SHA256 [11] của yêu cầu, dùng mã giao dịch của SePay làm khóa duy nhất để bỏ qua webhook bị gửi lặp, rồi tìm khoản thanh toán theo mã nội dung. Tiền đúng và còn hạn thì ghi nhận thanh toán; tiền thừa thì phần dư được ghi có vào ví; tiền về khi booking đã hết hạn giữ chỗ thì toàn bộ được ghi có vào ví. Giao dịch không khớp được giữ lại để Admin đối soát thủ công. Webhook tiền ra được dùng theo cách tương tự để tự động xác nhận các yêu cầu rút tiền.

## Thời gian thực

### Ghép kèo nhanh qua WebSocket

Chức năng ghép kèo nhanh cần trao đổi hai chiều liên tục: người chơi bắt đầu tìm, máy chủ báo tiến độ quét, đề xuất kèo, người chơi chấp nhận hoặc dừng. Vì vậy chức năng này dùng WebSocket [5] qua thư viện Socket.IO, kết nối thẳng tới matchmaking-service. Khi bắt tay, máy chủ kiểm tra access token, yêu cầu vai trò người chơi và kiểm tra tài khoản có đang bị khóa hay không. Các sự kiện trao đổi gồm tìm kèo, dừng tìm và chấp nhận từ phía người chơi; tiến độ, đề xuất, đã tham gia và lỗi từ phía máy chủ. Mọi dữ liệu gửi lên đều được kiểm bằng Zod, và việc tham gia kèo dùng lại đúng hàm nghiệp vụ của luồng tham gia thông thường nên mọi quy tắc giữ chỗ, ký quỹ vẫn được áp dụng.

### Thông báo qua Server-Sent Events

Thông báo và cập nhật số dư ví chỉ cần đẩy một chiều từ máy chủ xuống trình duyệt, nên nhóm dùng Server-Sent Events thay vì WebSocket. account-service giữ một kết nối SSE với mỗi người dùng đang mở ứng dụng; khi bất kỳ service nào phát sự kiện yêu cầu gửi thông báo, account-service lưu thông báo vào cơ sở dữ liệu rồi đẩy xuống kết nối tương ứng. finance-service cũng có một luồng SSE riêng cho chủ sân: khi doanh thu, số dư hay yêu cầu rút tiền thay đổi, luồng này báo cho màn hình tài chính của chủ sân tải lại số liệu mà không cần làm mới trang. Cả hai luồng đều tự đóng sau 10 phút để trình duyệt nối lại, nhờ vậy những kết nối bị bỏ quên không giữ service thức mãi, và bị cắt ngay khi tài khoản bị khóa.
