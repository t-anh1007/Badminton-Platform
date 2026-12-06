# Chuẩn bị bài báo NCKH theo template IEEE

Đề tài: *Confidence-Tiered Match Result Confirmation from Scoreboard Photos Using Vision-Language Models and Retrieval-Augmented Reasoning*

Lập ngày 10/11/2026. Nguồn đã đọc:
- `Template of Papers for Scientific Research.pdf`: mẫu *IEEE Transactions on Artificial Intelligence*.
- `báo cáo-nghiem-thu - test mẫu-AI.docx`.
- `phan-tich-nghiem-thu-bao-cao-ket-qua-AI.docx`.
- Code đang chạy production: `packages/ai`, `services/matchmaking-service/src/domain/confidence.ts` và `.env.example`.

---

## 0. Kết luận nhanh

Đã có đủ dữ liệu để viết phần **đọc ảnh và phân tầng tin cậy**. Phần này đã đo trên 59 ảnh thật, có khoảng tin cậy, kiểm định thống kê và 4 biểu đồ.

Phải xử lý 5 việc dưới đây trước khi viết bản hoàn chỉnh. Nếu bỏ qua, hội đồng sẽ hỏi trúng.

| # | Vấn đề | Vì sao nguy hiểm | Đề xuất |
|---|---|---|---|
| 1 | **Tiêu đề có "Retrieval-Augmented Reasoning" nhưng chưa có số liệu RAG nào** | Mẫu IEEE yêu cầu kết quả phải có dữ liệu đủ chứng minh (mục X.4) và cấm công bố dữ liệu "sơ bộ". Hội đồng sẽ hỏi "RAG cải thiện bao nhiêu?" mà nhóm không trả lời được. | A: đo nhanh tầng 2 trên 20–30 ca tranh chấp có đáp án (xem mục 4.3). B: bỏ RAG khỏi tiêu đề và đóng góp, chỉ nhắc RAG trong phần thiết kế và hướng phát triển. |
| 2 | **Mức Xanh trong thử nghiệm khác mức Xanh của production** | Production gắn `NO_CAPTURE_TIME` → Vàng cho ảnh không có EXIF (`confidence.ts:59`). Toàn bộ ảnh internet không có EXIF, vậy mà thử nghiệm vẫn có nhiều ảnh internet ở mức Xanh. Tức là thử nghiệm đã tắt tín hiệu giờ chụp. | Ghi rõ trong bài là tín hiệu nào bật, tín hiệu nào tắt và lý do. Cần file `per-image.json` có `levelReasons` của từng ảnh. |
| 3 | **"Xanh = tự chốt" chưa đúng với hệ thống** | Ở production, bản khai mức Xanh vẫn để đội kia phản đối trong 2 giờ, hết hạn mới chốt. 7 ảnh sai lọt vào Xanh vẫn có thể bị đội thua phản đối. | Dùng tên "eligible for auto-confirmation" và mô tả cửa sổ phản đối như một lớp an toàn độc lập. Lớp này chưa được đo, nên đưa vào phần hạn chế. |
| 4 | **Kappa 0,963 được tính giữa PO và Claude** | Claude không phải người chấm độc lập. Nếu ghi là inter-rater agreement thì sai về phương pháp. | Cho thành viên thứ hai (Tiến) chấm độc lập 59 ảnh rồi tính lại Cohen's kappa. Nếu không kịp thì bỏ con số này và ghi "single annotator" vào phần hạn chế. |
| 5 | **Script, dữ liệu và hình nằm trên máy khác, hình có nhãn tiếng Việt** | Bài tiếng Anh cần hình tiếng Anh. IEEE yêu cầu hình màu ≥ 300 dpi, line art ≥ 600 dpi, nhãn trục dạng "Tên đại lượng (đơn vị)" cỡ 8–10 pt. Hội đồng cũng có thể hỏi về khả năng lặp lại thí nghiệm. | Gom `analyze.py`, `per-image.json`, `graded-59.txt`, `likert-data.js` và thư mục `fig/` về một chỗ. Xuất lại hình bằng tiếng Anh, 600 dpi. |

Ngoài ra, khóa luận hiện ghi ở mục 5.1.6 là "chưa có số liệu, thuộc NCKH". Bây giờ đã có số liệu. Nhóm nên quyết định cập nhật khóa luận theo đúng các con số này, hoặc giữ nguyên và nói rõ lúc bảo vệ. Hai bên phải thống nhất.

---

## 1. Template thực sự yêu cầu gì

Đây là template *IEEE Transactions on AI* (bản Word, trình bày 2 cột). Template là **hướng dẫn trình bày**, không quy định nội dung từng mục. Các mục II–VI trong template nói về cách soạn văn bản, công thức và hình, **không phải** khung bài báo. Vì vậy bảng "đúc kết" bạn dán có một chỗ sai: nó ghép câu hỏi hội đồng vào "Section VI Graphics" và "Section III Math" của template. Câu hỏi hội đồng phải được ghép vào các mục của **bài báo mình viết** (mục 3 bên dưới).

| Thành phần | Quy định trong template | Ghi chú cho bài này |
|---|---|---|
| Tiêu đề | Viết hoa đầu từ, không viết hoa toàn bộ, không ghi "(Invited)", hạn chế viết tắt | "Vision-Language Models" viết đầy đủ. "RAG" chỉ dùng nếu đã đo. |
| Abstract | 150–250 từ, **một đoạn**, không có công thức, bảng, **chữ viết tắt**, chú thích hay trích dẫn. Phải tự đứng được và chứa 3–4 từ khóa. | Không dùng "VLM", "ROC", "AUROC" trong abstract, phải viết đầy đủ. |
| Impact Statement | ≤ 150 từ, nói về tác động thực tế và có số liệu (template lấy ví dụ 30% và 92%) | Có thể dùng 88,1% và mức giảm ca sai lọt từ 19 xuống 7 |
| Index Terms | Từ khóa xếp theo thứ tự chữ cái | Xem mục 5.3 |
| Chú thích trang 1 | Ngày gửi bài, nguồn tài trợ, đơn vị và email tác giả | Đơn vị: Khoa CNTT, ĐH Công nghiệp TP.HCM |
| Viết tắt | Định nghĩa ở lần dùng đầu trong thân bài, kể cả khi đã định nghĩa trong abstract | VLM, RAG, OCR, ECE, AUROC, CI |
| Công thức | Đánh số (1), (2) sát lề phải. Định nghĩa ký hiệu ngay trước hoặc sau công thức. Ký hiệu in nghiêng. Gọi là "(1)", không viết "Eq. (1)". | Danh sách công thức ở mục 5.2 |
| Bảng | Đánh số La Mã (TABLE I), tiêu đề **trên** bảng. Trong câu viết đầy đủ "Table". | |
| Hình | Ghi "Fig. 1." kể cả ở đầu câu, chú thích **dưới** hình. Rộng 1 cột (3,5 in) hoặc 2 cột (7,16 in). Màu ≥ 300 dpi, line art và bảng ≥ 600 dpi. Font Times, Arial hoặc Helvetica cỡ 8–10 pt. Hình không có viền. | Phải vẽ lại cả 4 hình hiện có bằng tiếng Anh |
| Trục biểu đồ | Ghi bằng chữ kèm đơn vị trong ngoặc, ví dụ "Accuracy (%)". Không ghi mỗi đơn vị, không ghi dạng tỉ số "Đại lượng/đơn vị". | Ví dụ "Confidence threshold", "Number of images" |
| Văn phong | Không viết rút gọn kiểu "don't". Dùng dấu phẩy Oxford. Viết "0.25", không viết ".25". "data" là danh từ số nhiều. Dùng "whereas" thay cho "while" khi so sánh. Được dùng "we" ở thể chủ động. | Số thập phân phải dùng dấu chấm: 0.43, không viết 0,43 |
| Kết luận | Không lặp lại abstract. Nêu ý nghĩa, ứng dụng và hướng mở rộng. | |
| Lời cảm ơn | Viết là "Acknowledgment" (không có "e"), dùng số ít | |
| Tài liệu tham khảo | Đánh số [1] theo thứ tự trích dẫn, đặt trong câu trước dấu chấm. Tên tác giả viết tắt tên riêng. Tên bài chỉ viết hoa chữ đầu. Có DOI nếu có. | Mục 6 |
| Tiểu sử tác giả | Không bắt buộc, bài hội nghị thường không có | Hỏi ban tổ chức |
| Chính sách | Bài phải là công trình gốc, không công bố dữ liệu "sơ bộ", phải đủ thông tin để người khác lặp lại thí nghiệm (mục X.4) | Đây là lý do vấn đề 1 và 5 quan trọng |

Quy định đặt tên file hình theo 5 ký tự họ tác giả (kiểu `ander1.tif`) chỉ áp dụng khi nộp cho tạp chí IEEE. Hội nghị của trường thường không yêu cầu, nên hỏi ban tổ chức.

---

## 2. Ba phần hội đồng soi kỹ nhất

### 2.1 Abstract và Impact Statement

Hội đồng kiểm tra:
- Đọc riêng abstract có biết được bài toán, cách làm, dữ liệu, kết quả bằng số và ý nghĩa không.
- Con số có khớp với bảng kết quả không.
- Abstract có nói quá điều đã chứng minh không.

Nhóm đã có đủ số liệu:

| Nội dung | Con số | Nguồn |
|---|---|---|
| Nỗi đau người dùng | Khảo sát: 9/30 (30%) tin việc AI tự chốt kết quả; 54% lo AI đọc sai | Khảo sát của khóa luận (Câu 15, Câu 19) |
| Dữ liệu | 59 ảnh bảng tỉ số thật: 32 ảnh internet/Facebook, 27 khung hình Roboflow | Báo cáo phân tích, mục 1 |
| Năng lực của mô hình | Đọc đúng toàn bộ 64,4% [51,7; 75,4]; đúng bên thắng 78,0% | Mục 4.1 |
| Phát hiện chính (kết quả âm) | Điểm tin cậy không tách được đúng và sai: AUROC 0,43, ECE 0,306 | Mục 4.3 |
| Hiệu quả của phân tầng | Ngưỡng tin cậy ≥ 0,95 để lọt 19 ảnh sai; phân tầng chỉ để lọt 7. 88,1% ảnh không bị chốt sai; độ chính xác của mức Xanh 80,6% | Mục 4.3 và 4.4 |

Còn thiếu: tỉ lệ ảnh được tự động hóa, tức tỉ lệ người dùng không phải kiểm tay. Con số này tính được ngay từ dữ liệu đang có: Xanh 36/59 = 61%. Cần báo cáo cùng với 88,1%, vì một hệ thống đẩy hết sang Vàng cũng đạt 100% "không chốt sai".

### 2.2 Research Methodology

Hội đồng kiểm tra: phương pháp có đúng về lý thuyết không, mới ở đâu, có lặp lại được không, và công thức dùng vào đâu.

| Cần có | Đã có chưa | Ghi chú |
|---|---|---|
| Sơ đồ pipeline tiếng Anh, rộng 1 hoặc 2 cột | Có bản tiếng Việt (`docs/assets/pipe line AI.drawio.png`) | Vẽ lại bằng tiếng Anh, gọn theo chiều ngang, chữ ≥ 8 pt |
| Định nghĩa hình thức của hàm phân tầng | Có trong code: Đỏ nếu có lý do nghiêm trọng, Vàng nếu có bất kỳ lý do nào, còn lại Xanh | Viết thành công thức (1) |
| Danh sách tín hiệu và ngưỡng | Có trong code: chụp trước giờ chơi > 30 phút, chụp sau ca > 2 giờ, dHash Hamming ≤ 6, độ chắc của ô 0,9 | Ghi rõ tín hiệu nào **bật trong thử nghiệm** (vấn đề 2) |
| Chuỗi mô hình và tham số | Có trong code: Gemini `gemini-3.5-flash-lite` → Cloudflare `llama-4-scout-17b-16e-instruct` → Groq → OpenRouter; temperature 0; timeout 12 s mỗi lần gọi, ngân sách 30 s; tối đa 3 ảnh song song; ảnh thu về cạnh dài 1600 px; ép JSON schema | Ghi vào phần thiết lập thực nghiệm |
| Prompt hệ thống | Có trong code (`packages/ai`) | Đưa nguyên văn vào phụ lục để lặp lại được |
| Luật hợp lệ tỉ số cầu lông | Có: 21 điểm, cách 2 điểm, chạm 30, BO3/BO5 | Có thể viết thành công thức |
| Pseudocode | Chưa có | Viết "Algorithm 1: Tiered confirmation" |
| Cơ chế RAG (nếu giữ trong bài) | Có thiết kế: tìm kiếm lai, RRF với k = 60, lấy 6 đoạn, ngưỡng 0,85, kiểm tra trích dẫn | Chưa có số liệu (vấn đề 1) |

### 2.3 Experiments and Results

Hội đồng kiểm tra:
- Thực nghiệm là thật hay chỉ là lý thuyết.
- Dữ liệu và nhãn có tin được không.
- Có so sánh với một baseline không.
- Thống kê có đúng không.
- Kết luận có vượt quá dữ liệu không.

| Cần có | Đã có | Còn thiếu hoặc cần sửa |
|---|---|---|
| Bảng mô tả dataset | Có: nguồn, số ảnh, số ảnh mỗi mô hình đọc, giấy phép Roboflow CC BY 4.0 | Thêm số ván, số ảnh có 1/2/3 ván, loại bảng (TV, bảng lật, bảng điện tử). Ghi rõ là **không có tập train** vì đây là đánh giá zero-shot. |
| Quy trình gán nhãn | Có: PO nhập tỉ số thật, chấm 2 thang Likert | Thêm người chấm thứ hai (vấn đề 4) |
| Định nghĩa chỉ số | Có: đúng cấp ảnh, cấp ván, cấp ô, đúng bên thắng | Viết thành công thức |
| Bảng kết quả kèm CI 95% | Có: Wilson cho tỉ lệ, bootstrap 10.000 lần | Giữ nguyên |
| **Baseline** | Có: "chỉ dùng ngưỡng tin cậy" so với "phân tầng" | Đây là phép so sánh chính của bài. Nên thêm baseline "chỉ dùng Gemini" và "chỉ dùng Cloudflare" (đã có số theo mô hình). |
| Kiểm định | Có: Fisher và Mann–Whitney theo mô hình và theo nguồn ảnh | Nêu rõ là chưa hiệu chỉnh đa so sánh và mô hình không được gán ngẫu nhiên |
| Phân tích lỗi | Có 5 kiểu lỗi kèm tên ảnh | Thêm cột "tín hiệu nào bắt được lỗi" |
| Phân tích thành phần (ablation) | Có một phần: quy tắc nhiều tín hiệu ở mục 4.4 | Mục 4.4 được thiết kế **sau khi đã xem dữ liệu**. Phải ghi là thăm dò, hoặc kiểm lại trên tập ảnh mới. |
| Độ trễ và chi phí | **Chưa có** | Lấy từ `AiCallLog`: độ trễ trung bình và p95 mỗi ảnh, số lần rơi xuống nguồn dự phòng, số token. Hội đồng hay hỏi "chạy mất bao lâu". |
| Ảnh ví dụ | **Chưa có** | 1 hình gồm 2–3 ảnh bảng tỉ số kèm kết quả AI đọc, có 1 ca đúng và 1 ca sai. Chỉ dùng ảnh Roboflow (CC BY 4.0, ghi nguồn) hoặc ảnh nhóm tự chụp. Không dùng ảnh Facebook vì vướng bản quyền. |

---

## 3. Năm câu hỏi của hội đồng: trả lời ở mục nào và đã có minh chứng chưa

| Câu hỏi | Trả lời ở mục nào của bài | Câu trả lời ngắn (dựa trên dữ liệu thật) | Minh chứng |
|---|---|---|---|
| 1. Nghiên cứu giải quyết vấn đề gì? | Abstract, Impact Statement, I. Introduction | Kèo cầu lông nghiệp dư có đặt cọc cần một kết quả mà cả hai đội chấp nhận. Gõ tay dễ gian lận, còn Admin duyệt hết thì không kham nổi. Câu hỏi nghiên cứu: VLM đọc ảnh bảng tỉ số có dùng an toàn để xác nhận kết quả không, và khi nào được tự chốt? | Khảo sát (Câu 15 và 19); bối cảnh nền tảng COURTIN |
| 2. Mô hình hay công thức này có ý nghĩa gì? | III. Proposed Method | Hàm phân tầng (1) biến các tín hiệu độc lập thành quyết định Xanh/Vàng/Đỏ. ECE (4) đo độ lệch giữa độ tự tin và độ đúng. AUROC (5) đo khả năng xếp hạng ca đúng trên ca sai. Wilson (3) cho khoảng tin cậy khi mẫu nhỏ. | Công thức ở mục 5.2 |
| 3. Mô hình được ứng dụng vào đâu trong dự án? | III-A System overview, Fig. 1 | Nằm trong matchmaking-service, ở bước người chơi khai kết quả kèo xếp hạng. Mức tin cậy quyết định thời hạn phản đối (Xanh 2 giờ, Vàng 6 giờ, Đỏ chuyển Admin). Kết quả chốt kéo theo chia tiền tạm giữ và cập nhật rating. | Code `confidence.ts`, `resultOcr.ts`; sơ đồ tuần tự UC16a trong khóa luận |
| 4. Thu thập dữ liệu và thiết kế thực nghiệm thế nào? | IV. Experimental Setup | 112 ảnh đã chạy, giữ lại 59 ảnh có chấm. Ground truth do người nhập. Không huấn luyện mô hình nên không chia train/test. Chạy đúng chuỗi production. | Bảng dataset; ngày chạy 09/11/2026; tham số ở mục 2.2 |
| 5. Đánh giá thực nghiệm thế nào? | IV-C Metrics, V. Results | Đo khách quan bằng so khớp chính xác, kèm CI 95%. So với baseline "chỉ dùng ngưỡng tin cậy". Thêm kiểm định Fisher và Mann–Whitney, biểu đồ reliability, ROC, đường ngưỡng. Likert chỉ là đánh giá phụ. | Các bảng và hình ở mục 4 của báo cáo phân tích |

Câu hỏi phụ hội đồng hay hỏi, nên chuẩn bị sẵn:
- "Tại sao không train hay fine-tune một mô hình OCR riêng?" → Nhóm dùng gói miễn phí, không có dữ liệu train, và mục tiêu là chính sách an toàn quanh một mô hình có sẵn.
- "59 ảnh có đủ không?" → Thừa nhận là nhỏ. Khoảng tin cậy rộng (52–75%) đã được báo cáo. Kết luận chính (AUROC < 0,5) vẫn đứng vững vì cận trên của khoảng tin cậy chỉ là 0,60.
- "Ai chọn ảnh, có thiên lệch không?" → PO chọn. Ghi vào phần hạn chế.
- "Tại sao Cloudflare kém?" → 42,1% so với 75,0%, Fisher p = 0,020. Đây là nhánh dự phòng, nên điểm yếu lộ ra khi Gemini hết hạn mức.

---

## 4. Danh sách việc cần chuẩn bị (ưu tiên giảm dần)

### 4.1 Bắt buộc trước khi viết bản cuối
1. Chốt phương án RAG (vấn đề 1).
2. Lấy `per-image.json` có `levelReasons`, và xác nhận danh sách tín hiệu đã bật khi chạy thử nghiệm (vấn đề 2).
3. Gom script và dữ liệu về một thư mục, ghi lệnh chạy lại.
4. Xuất lại 4 hình bằng tiếng Anh, 600 dpi: Likert distribution, reliability diagram, ROC, threshold chart.
5. Vẽ hình pipeline tiếng Anh (Fig. 1).
6. Tính thêm: tỉ lệ tự động hóa (Xanh 36/59), tỉ lệ ảnh đúng bị đẩy sang Vàng (9/38), tỉ lệ lỗi bị chặn (14/21 = 66,7%).

### 4.2 Nên có để bài chắc hơn
7. Người chấm thứ hai độc lập chấm lại 59 ảnh để tính Cohen's kappa thật.
8. Độ trễ và chi phí từ `AiCallLog`.
9. Một hình ví dụ ảnh bảng tỉ số kèm kết quả AI đọc (Roboflow hoặc ảnh tự chụp).
10. Một tập ảnh mới khoảng 30 ảnh để kiểm lại quy tắc ở mục 4.4, tránh bị nói là overfit.

### 4.3 Nếu giữ RAG trong tiêu đề (phương án A)
- Dựng 20–30 ca tranh chấp có đáp án. Mỗi ca gồm kết quả AI đã đọc từ ảnh của hai đội, các tín hiệu kiểm tra và kết quả đúng theo luật do PO quyết.
- Chạy tầng 2 và đo:
  - Kết quả đúng.
  - Tỉ lệ trích dẫn hợp lệ.
  - Tỉ lệ bị từ chối ở ngưỡng 0,85 (chuyển Admin).
  - Độ trễ.
- So với baseline **không có RAG**: cùng mô hình nhưng không đưa đoạn luật vào prompt. Đây là ablation cần nhất để chứng minh RAG có ích.

### 4.4 Câu hỏi cần nhóm trả lời
- Bài nộp hội nghị nào, hạn nộp ngày nào, giới hạn mấy trang, có bắt nộp bản 2 cột không?
- Thứ tự tác giả, email, người liên hệ chính (corresponding author)?
- Có cần tiểu sử và ảnh tác giả không?

---

## 5. Dàn ý đề xuất (6–8 trang, 2 cột)

| Mục | Nội dung | Bảng / Hình / Công thức | Số trang |
|---|---|---|---|
| Title, Abstract, Impact Statement, Index Terms | Mục 5.3 | | 0,5 |
| I. Introduction | Bối cảnh kèo cầu lông có đặt cọc. Vấn đề niềm tin (số liệu khảo sát). Câu hỏi nghiên cứu. 3–4 đóng góp. Bố cục bài. | | 0,75 |
| II. Related Work | OCR và VLM đọc chữ trong ảnh; độ hiệu chuẩn và độ tự tin của mô hình; selective prediction / human-in-the-loop; RAG cho phán quyết theo luật (nếu giữ) | | 0,75 |
| III. Proposed Method | A. Tổng quan hệ thống và vị trí trong nền tảng. B. Đọc ảnh bằng chuỗi VLM có dự phòng. C. Kiểm luật và ghép cột. D. Hàm phân tầng và cửa sổ phản đối. E. Tầng 2 RAG (nếu giữ). | Fig. 1, Algorithm 1, (1), (2), (7) | 1,5 |
| IV. Experimental Setup | A. Dataset. B. Ground truth và quy trình chấm. C. Chỉ số và thống kê. D. Môi trường chạy. | TABLE I, (3)–(6) | 1 |
| V. Results | A. Độ chính xác đọc ảnh. B. Theo mô hình và theo nguồn ảnh. C. Độ tin cậy của điểm tin cậy. D. Ngưỡng tin cậy so với phân tầng. E. Phân tích lỗi. F. RAG (nếu có). | TABLE II–V, Fig. 2–5 | 2 |
| VI. Discussion and Limitations | Vì sao điểm tin cậy tự báo không dùng được. Lỗi thiếu ván không bắt được bằng luật. Vai trò của đội kia xác nhận. Các hạn chế. | | 0,5 |
| VII. Conclusion | Không lặp lại abstract | | 0,25 |
| References | Khoảng 15–25 tài liệu | | 0,75 |

### 5.1 Bảng và hình dự kiến

| Mã | Nội dung | Dữ liệu |
|---|---|---|
| TABLE I | Mô tả dataset theo nguồn, mô hình và số ván | Có |
| TABLE II | Độ chính xác cấp ảnh, cấp ván, cấp ô và đúng bên thắng, kèm CI 95% | Có |
| TABLE III | So sánh theo mô hình và theo nguồn ảnh, kèm Fisher và Mann–Whitney | Có |
| TABLE IV | Ngưỡng tin cậy so với phân tầng: số ảnh Xanh, số ảnh sai lọt, precision, tỉ lệ tự động hóa | Có (tỉ lệ tự động hóa cần tính thêm) |
| TABLE V | Phân loại lỗi và tín hiệu bắt được lỗi | Có một phần |
| TABLE VI | Kết quả RAG so với không dùng RAG | **Chưa có** |
| Fig. 1 | Pipeline | Cần vẽ lại bằng tiếng Anh |
| Fig. 2 | Ảnh ví dụ kèm kết quả AI đọc | Cần làm |
| Fig. 3 | Reliability diagram | Có, cần xuất tiếng Anh |
| Fig. 4 | Đường ROC | Có, cần xuất tiếng Anh |
| Fig. 5 | Số ảnh tự chốt và số ảnh sai lọt theo ngưỡng | Có, cần xuất tiếng Anh |

### 5.2 Công thức dự kiến (mỗi công thức có ý nghĩa và chỗ dùng trong dự án)

1. **Hàm phân tầng**, đúng như `levelOf` trong `confidence.ts`:
   L(R) = Red nếu R ∩ R_red ≠ ∅; Yellow nếu R ≠ ∅; Green nếu ngược lại.
   Trong đó R là tập lý do của bản khai, R_red = {EXACT_DUPLICATE, CAPTURED_BEFORE_START}.
2. **Cửa sổ phản đối** theo mức: T(L) = 2 giờ với Xanh, 6 giờ với Vàng, chuyển Admin với Đỏ. Hạn rơi vào khoảng 23:00–07:00 thì dời sang 08:00 sáng hôm sau.
3. **Khoảng Wilson** cho tỉ lệ p̂ với n mẫu, dùng ở mọi bảng tỉ lệ.
4. **ECE** = Σ_m (|B_m| / n) · |acc(B_m) − conf(B_m)|: độ lệch giữa độ tự tin và độ đúng.
5. **AUROC**: xác suất một ảnh đúng được mô hình cho điểm tin cậy cao hơn một ảnh sai. Giá trị 0,5 là ngẫu nhiên.
6. **Tỉ lệ an toàn** S = 1 − |{i : L_i = Green ∧ ảnh i đọc sai}| / n, đi kèm **tỉ lệ tự động hóa** A = |{i : L_i = Green}| / n.
7. *(Nếu giữ RAG)* **RRF**: score(d) = Σ_i 1 / (k + rank_i(d)) với k = 60.
8. *(Tùy chọn)* **Khoảng cách Hamming** giữa hai dHash 64 bit, ngưỡng ≤ 6 để coi là ảnh gần trùng.

### 5.3 Bản nháp đầu (chỉ dùng số đã đo)

**Title (phương án B, không có RAG):** *Confidence-Tiered Confirmation of Badminton Match Results from Scoreboard Photographs Using Vision-Language Models*

**Abstract (khoảng 230 từ, không viết tắt):**
> Amateur badminton matches played with deposits on community platforms need a result that both teams accept, yet manual score entry invites disputes and administrator review does not scale. We study whether scoreboard photographs read by vision-language models can confirm match results safely when the model output is routed through a confidence tier instead of being trusted directly. The approach, deployed in a microservice-based badminton platform, reads each photograph with a fallback chain of hosted vision-language models under a fixed time budget, validates the extracted set scores against badminton scoring rules, maps scoreboard columns to the registered teams, and assigns each claim to a green, yellow, or red tier from independent evidence signals; only green claims become eligible for automatic confirmation after the opposing team's objection window. On 59 real scoreboard images, comprising 32 broadcast and casual photographs and 27 frames from a public video dataset, the model chain read every set correctly in 64.4% of the images and identified the leading side in 78.0%. The confidence reported by the models did not separate correct from incorrect readings, with an area under the receiver operating characteristic curve of 0.43 and an expected calibration error of 0.306, so a confidence threshold alone would have accepted 19 wrong readings. The tiered policy reduced this number to 7 and kept 88.1% of the images free of wrong automatic confirmation. These results suggest that model readings are valuable as drafts but require rule-based and human signals before a result is finalized.

**Impact Statement (≤ 150 từ):**
> Community sports platforms increasingly hold players' deposits until a match result is agreed, which turns score reporting into a trust problem. Our survey of badminton players found that only 30% would trust an artificial intelligence system to confirm results on its own. This study shows that photographing the scoreboard is a practical input, but that the confidence values returned by current hosted vision-language models are not reliable enough to decide alone. By combining model readings with scoring-rule checks, team-name matching, and an objection window for the opposing team, the platform let 7 instead of 19 wrong readings pass the automatic path in a test of 59 real images. The design can be reused for other amateur sports with visible scoreboards, and it offers a measured baseline for deciding when an automated result may be finalized without administrator review.

**Index Terms (thứ tự chữ cái):** badminton, confidence calibration, human-in-the-loop, optical character recognition, vision-language models *(thêm retrieval-augmented generation nếu giữ RAG)*.

**Contributions (nháp):**
1. A deployed confidence-tiered pipeline that turns vision-language model readings of scoreboard photographs into green, yellow, or red claims using rule validation, team-name matching, and evidence signals.
2. An evaluation on 59 real scoreboard images with human ground truth, reporting image-, set-, and cell-level accuracy with 95% confidence intervals.
3. Evidence that the self-reported confidence of two hosted models is not calibrated for this task (area under the curve 0.43), together with a threshold analysis showing why confidence alone cannot gate automatic confirmation.
4. A failure taxonomy showing that most errors that slip through are missing-set readings, which rule checks cannot detect, motivating confirmation by the opposing team.

---

## 6. Tài liệu tham khảo nên có (cần tra lại DOI trước khi dùng)

| Chủ đề | Tài liệu | Dùng ở mục |
|---|---|---|
| RAG | P. Lewis et al., "Retrieval-augmented generation for knowledge-intensive NLP tasks," NeurIPS 2020 | II, III-E |
| RRF | G. V. Cormack, C. L. A. Clarke, S. Büttcher, SIGIR 2009 | III-E |
| Hiệu chuẩn, ECE | C. Guo, G. Pleiss, Y. Sun, K. Q. Weinberger, "On calibration of modern neural networks," ICML 2017 | II, IV-C |
| Độ tự tin của mô hình ngôn ngữ lớn | S. Kadavath et al., "Language models (mostly) know what they know," arXiv 2022; M. Xiong et al., "Can LLMs express their uncertainty?," ICLR 2024 | II, VI |
| Selective prediction, từ chối trả lời | Y. Geifman, R. El-Yaniv, "Selective classification for deep neural networks," NeurIPS 2017 | II |
| Khoảng Wilson | E. B. Wilson, J. Amer. Statist. Assoc., 1927 | IV-C |
| Bootstrap | B. Efron, R. J. Tibshirani, *An Introduction to the Bootstrap*, 1993 | IV-C |
| Cohen's kappa | J. Cohen, Educ. Psychol. Meas., 1960 | IV-B |
| Dataset Roboflow | Trang dataset trên Roboflow Universe, ghi giấy phép CC BY 4.0 | IV-A |
| Mô hình sử dụng | Tài liệu Gemini API, Cloudflare Workers AI (Llama 4 Scout) | IV-D |
| VLM đọc chữ trong ảnh | Chọn 1–2 bài benchmark OCR cho VLM (ví dụ OCRBench) | II |

Không trích dẫn tài liệu không đọc được bản gốc. Mỗi tài liệu phải tra đúng tên, năm, nơi đăng và DOI.
