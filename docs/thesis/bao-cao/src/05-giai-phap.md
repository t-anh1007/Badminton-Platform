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

**Đọc ảnh bảng tỉ số.** Bộ dữ liệu gồm 59 ảnh bảng tỉ số thật (32 ảnh lấy từ các trang tin và mạng xã hội, 27 ảnh cắt từ video trận đấu công khai) với tổng cộng 100 set, mỗi ảnh có tỉ số đúng do người nhập tay. Các ảnh được đọc ngày 09/11/2026 qua chuỗi dự phòng thật: Gemini 3.5 Flash-Lite đọc 40 ảnh cho tới khi hết hạn mức miễn phí, Llama 4 Scout trên Cloudflare Workers AI đọc 19 ảnh còn lại. Một ảnh được tính là đúng chỉ khi mọi set, mọi ô đều khớp.

Table: Độ chính xác đọc ảnh trên 59 ảnh thật
Widths: 30,24,46
| Mức đánh giá | Số đúng | Tỉ lệ (khoảng tin cậy 95%) |
|---|---|---|
| Cả ảnh | 38 / 59 | 64,4% (51,7–75,4%) |
| Từng set | 75 / 100 | 75,0% (65,7–82,5%) |
| Từng ô điểm | 163 / 200 | 81,5% (75,5–86,3%) |
| Bên dẫn trước | 46 / 59 | 78,0% (65,9–86,6%) |

Cứ ba ảnh thì vẫn có một ảnh sai ít nhất một chỗ, nên kết quả đọc ảnh một mình không đủ để chốt trận. Mô hình dự phòng là điểm yếu: Gemini đọc đúng 30/40 ảnh (75,0%), còn Llama 4 Scout chỉ đúng 8/19 ảnh (42,1%), khác biệt có ý nghĩa thống kê (kiểm định Fisher, p = 0,020). Nghĩa là độ chính xác giảm rõ mỗi khi hạn mức của Gemini hết.

Phát hiện quan trọng hơn là điểm tự tin của mô hình không cho biết ảnh nào đọc đúng. Mô hình báo độ chắc chắn từ 0,90 trở lên cho 57/59 ảnh, nhưng AUROC chỉ đạt 0,43 (khoảng tin cậy 95%: 0,26–0,60), tức không tốt hơn đoán ngẫu nhiên. Ở các ảnh mô hình báo chắc chắn tuyệt đối 1,00, chỉ 8/19 ảnh thực sự đúng. Bảng 5.4 so sánh chính sách xếp mức của hệ thống với cách đơn giản là đặt ngưỡng trên điểm tự tin.

Table: Số ảnh được cho đi tiếp tự động theo từng chính sách
Widths: 40,20,20,20
| Chính sách | Tự động | Trong đó sai | Độ chính xác dương |
|---|---|---|---|
| Độ chắc chắn ≥ 0,80 | 57 | 19 | 66,7% |
| Độ chắc chắn ≥ 0,95 | 55 | 19 | 65,5% |
| Độ chắc chắn ≥ 0,99 | 35 | 12 | 65,7% |
| Chính sách xếp mức (mức Xanh) | 36 | 7 | 80,6% |

Nâng ngưỡng tự tin chỉ loại bớt ảnh đúng và ảnh sai với tỉ lệ gần như nhau, nên độ chính xác dương luôn quanh mức hai phần ba. Chính sách xếp mức cho đi tiếp 36 ảnh, chỉ 7 ảnh sai, và trả 14/21 ảnh đọc sai về cho người khai kiểm tra lại. Tính chung, 52/59 ảnh (88,1%) không rơi vào trường hợp đọc sai mà vẫn được tự chốt. Phần lớn ảnh mức Vàng bị chặn bởi một tín hiệu nằm ngoài mô hình: tên trên cột tỉ số không khớp với tên các thành viên đã đăng ký. Cái giá phải trả là 9/38 ảnh đọc đúng cũng phải kiểm tra lại.

Table: Các loại lỗi trong 21 ảnh đọc sai
Widths: 46,24,30
| Loại lỗi | Số ảnh | Vẫn đạt mức Xanh |
|---|---|---|
| Đọc sai chữ số | 9 | 1 |
| Thiếu set | 6 | 6 |
| Đọc cột thành hàng | 3 | 0 |
| Không có câu trả lời | 2 | 0 |
| Thêm một set 0–0 | 1 | 0 |

Sáu trong bảy ảnh sai lọt qua mức Xanh là lỗi thiếu set: ảnh có cả set trước hoặc set đang đánh dở, và mô hình chỉ trả về các set đã xong. Tỉ số còn lại vẫn hợp luật nên không quy tắc nào bắt được. Đây là lý do cửa sổ phản đối của đội kia luôn được giữ trong quy trình: một bản khai mức Xanh chưa phải kết quả cuối cho tới khi hết hạn phản hồi, và đội bị thiệt bởi kết quả sai có đủ động cơ để phản đối.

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

**Những điều rút ra.** Hai phép đo cùng chỉ ra một điều: điểm tự tin do mô hình tự báo không nên là cổng duy nhất để cho một kết quả đi tiếp. Ở bước đọc ảnh, AUROC 0,43 cho thấy điểm này gần như vô nghĩa; ở tầng 2, có ca mô hình báo độ tin cậy 0,85, đủ ngưỡng công bố, trong khi chính phần ghi chú của nó đề nghị chuyển Admin. Các tín hiệu nằm ngoài mô hình, như khớp tên thành viên, luật tỉ số, giờ chụp hay ảnh trùng, mới là thứ tạo nên khác biệt. Kết quả này ủng hộ nguyên tắc thiết kế đã nêu ở mục 5.1.1.

Các số liệu trên có giới hạn rõ ràng. Bộ ảnh và đáp án do một người chọn và chấm; mô hình đọc từng ảnh không được chọn ngẫu nhiên mà phụ thuộc vào hạn mức miễn phí; ảnh lấy từ Internet không có giờ chụp nên các kiểm tra về giờ chụp và ảnh trùng phải tắt khi đo. Ở tầng 2, bộ ca là tổng hợp, chỉ chạy một mô hình và tối đa hai lượt do giới hạn hạn mức. Đánh giá trên ảnh chụp thật từ các trận đấu diễn ra trên nền tảng, có đủ thông tin giờ chụp, là việc cần làm tiếp theo.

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
