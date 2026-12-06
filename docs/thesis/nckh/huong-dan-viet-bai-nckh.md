# Hướng dẫn viết bài NCKH (IEEE short paper) — ngữ cảnh mang sang chat mới

Lập ngày 13/11/2026, rút từ quá trình viết bài *Confidence-Tiered Match Result Confirmation from Scoreboard Photos Using Vision-Language Models* (bản đã sửa theo góp ý của thầy ngày 12/11/2026).

**Cách dùng:** mở chat mới, bảo Claude đọc file này trước, rồi nêu đề tài bài mới. Mẫu câu mở đầu ở mục 11.

---

## 1. Bối cảnh

| Mục | Giá trị |
|---|---|
| Hệ thống nguồn | **COURTIN**, nền tảng cầu lông của đồ án tốt nghiệp (repo này). Bài báo lấy dữ liệu và code thật từ hệ thống. Không gọi tên khác (đã từng gõ nhầm "FlowMoney"). |
| Tác giả | Tuan Anh Nguyen, Chi Tien Tran, and Nam Huynh (thứ tự này) |
| Email | tuananh20041007@gmail.com, trantien3791@gmail.com, huynhnam@iuh.edu.vn |
| Đơn vị | Khoa CNTT, Trường ĐH Công nghiệp TP.HCM (IUH) |
| Tài trợ | Không có |
| Mẫu trình bày | *IEEE Transactions on Artificial Intelligence* (Word, Letter, 2 cột) — file `Template of Papers for Scientific Research.pdf` |
| Ngôn ngữ | Bài viết tiếng Anh; trao đổi với nhóm bằng tiếng Việt |
| Hạn nộp bài 1 | 15/11/2026 |

## 2. Yêu cầu của thầy (bắt buộc)

Thầy nhận xét bản 7 trang ngày 12/11/2026 và đặt 6 quy tắc chung:

1. **Short paper tối đa 5 trang** (2 cột).
2. **Chỉ 1 câu hỏi nghiên cứu (RQ).** Nguyên văn ý thầy: journal lớn mới cần tới 4 RQ.
3. **Tối đa 15 tài liệu tham khảo, mới nhất có thể (gần 2026), và phải kiểm tra từng tài liệu tham chiếu đúng.**
4. **Hình ít chữ.** Phần giải thích hình viết dưới hình và **do người (nhóm) viết**.
5. **Bảng đơn giản.** Phần giải thích bảng viết dưới bảng và **do người viết**.
6. **Mô tả kỹ dữ liệu và thiết kế thực nghiệm.**

Thêm:
- **Người (nhóm) quyết định nội dung** Abstract, Methodology, Experiment & Result. Claude chỉ soạn nháp, đánh dấu rõ chỗ nhóm phải duyệt.
- Hình rộng quá 1 cột thì thầy yêu cầu **xếp dọc lại** cho vừa 1 cột.
- **Bỏ chú thích trang 1** (ngày gửi bài, đơn vị tác giả): thầy gạch bỏ.

## 3. Quy định template IEEE cần nhớ

| Thành phần | Quy định |
|---|---|
| Tiêu đề | Viết hoa đầu từ, hạn chế viết tắt |
| Abstract | 150–250 từ, 1 đoạn; không công thức, bảng, trích dẫn, chữ viết tắt. Phải tự đứng được: bài toán, cách làm, dữ liệu, kết quả bằng số. Đặt ở **cột trái** của phần 2 cột (không trải ngang trang). |
| Impact Statement | ≤ 150 từ, nêu tác động thực tế, có số liệu |
| Index Terms | Xếp theo thứ tự chữ cái |
| Viết tắt | Định nghĩa ở lần dùng đầu trong thân bài, kể cả khi đã có trong abstract |
| Công thức | Đánh số (1), (2) sát lề phải; gọi là "(1)", không viết "Eq. (1)"; định nghĩa ký hiệu ngay cạnh |
| Bảng | Số La Mã (TABLE I), tiêu đề **trên** bảng; trong câu viết "Table I" |
| Hình | "Fig. 1." kể cả đầu câu, chú thích **dưới** hình; rộng 1 cột 3,5 in (hoặc 2 cột 7,16 in); line art ≥ 600 dpi; font Arial/Helvetica/Times 8–10 pt; không viền |
| Trục biểu đồ | Ghi chữ kèm đơn vị trong ngoặc, vd "Accuracy (%)" |
| Văn phong | Không viết rút gọn ("don't"); dấu phẩy Oxford; "0.25" không ".25"; "data" số nhiều; được dùng "we" chủ động |
| Kết luận | Không lặp lại abstract |
| Lời cảm ơn | "Acknowledgment" (không có "e") |
| Tài liệu | Đánh số [1] theo thứ tự trích dẫn, đặt trước dấu chấm; tên riêng tác giả viết tắt; tên bài chỉ viết hoa chữ đầu; có DOI nếu có |
| Chính sách | Bài phải đủ thông tin để người khác lặp lại thí nghiệm |

Bố cục bài 1 (5 trang, đã duyệt): I. Introduction (1 RQ, 3 đóng góp) · II. Related Work · III. Proposed Method · IV. Experimental Data and Design (Data Collection, Ground Truth, Test Runs, Measures and Baseline) · V. Results · VI. Discussion and Conclusion · Acknowledgment · References.

## 4. Giọng văn: "người làm dự án tự kể"

Nhóm muốn văn tường thuật kỹ thuật của người trực tiếp làm hệ thống, tránh văn học thuật rập khuôn (vừa đọc tự nhiên vừa giảm bị gắn cờ đạo văn).

**Không dùng đại từ nhân xưng** (we, I, you, our, us, he, she), kể cả ở Abstract — PO chốt ngày 14/11/2026. Template IEEE chỉ *cho phép* ngôi thứ nhất ("If you wish, you may write in the first person…"), không bắt buộc. Thay bằng: "This study"/"The paper" (dùng có chừng mực, không lặp liền nhau), chủ ngữ là thành phần hệ thống ("the platform", "the service", "the chain"), hoặc câu bị động. Trước khi dựng Word, quét: `\b(we|our|us|I|you|he|she)\b` (bỏ qua "Table I", "Section I", tên viết tắt tác giả).

**Nên:**
- Câu ngắn, chủ ngữ cụ thể: "COURTIN is a badminton platform…", "The production reading pipeline was run on 59 real scoreboard images…", "Only the images that the product owner finished grading were kept…".
- Nói việc cụ thể đã làm và lý do: "Photos are uploaded at full quality, because compressing them in the browser would strip the metadata that the checks need."
- Nói thẳng điều không phải do thiết kế: "The last column is not a design choice: Gemini read images until its free quota ran out…".
- Kết quả âm thì nói thẳng: "high confidence did not mean a safe reading."
- Mỗi đoạn giải thích hình/bảng 2–4 câu: hình/bảng cho thấy gì → con số đáng chú ý → nghĩa là gì cho hệ thống.

**Tránh:**
- Cụm sáo: "In recent years…", "plays a crucial role", "To address this challenge", "novel framework", "paves the way", "comprehensive", "leverage", "significantly" (khi không có kiểm định), "deterministically".
- Phóng đại vượt dữ liệu: "solves", "guarantees", "eliminates".
- Thuật ngữ không đúng môn: cầu lông dùng **set** (ván), **scoreboard**, không dùng "game", "score-sheet".

**Bẫy sự thật đã từng mắc (soát kỹ khi nhóm tự viết lại):**
- Ghi 2 RQ trong khi bài chỉ có 1.
- "30 s per image" — thực ra 12 s mỗi lần gọi, 30 s cho cả lượt tải lên.
- "the complaint period has not expired", "pre-stored models", "diminished" — sai so với hệ thống.
- Quên ghi miền [0, 1] của độ tin cậy.
- Ghi PO chấm "without seeing the model's labels" — **sai**: trang chấm đặt ảnh cạnh kết quả AI đọc (không phải chấm mù).
- Nói phân tầng tốt hơn nhờ "độ tin cậy từng ô" — sai, vì baseline cũng dùng độ tin cậy ô thấp nhất; lý do thật là bước ghép cột.
- Nói ảnh AI không trả lời bị chặn do phạm luật điểm — sai, chúng vàng vì AI không đọc được.

## 5. Nguyên tắc trung thực (không thương lượng)

- **Không bịa số liệu.** Thiếu số thì đo thật (như đã đo RAG 120 lượt) hoặc bỏ phần đó khỏi bài. Không "phỏng đoán số liệu từ dự án".
- **Không bịa tài liệu tham khảo** hay tên dataset. Không biết tên thật thì ghi mô tả chung trung thực (vd tài liệu Roboflow [12] hiện chỉ ghi mô tả + giấy phép CC BY 4.0; nên bổ sung tên/link thật khi tìm lại được).
- Mọi con số trong bài phải truy được về script/dữ liệu (`ai-notes/nckh-paper/recompute.js`, `ocr59.json`, `ai-notes/eval/rag/analyze.mjs`…). Viết xong phải đối chiếu lại từng số.
- Ghi rõ hạn chế: một người chọn và chấm ảnh; mô hình không được gán ngẫu nhiên (do hết quota); team là tên giả lập từ tên in trên ảnh; tín hiệu EXIF/trùng ảnh bị tắt vì ảnh internet không có metadata; biến thể chặt hơn được thiết kế **sau khi xem dữ liệu** (chỉ là thăm dò).
- Kappa giữa PO và Claude **không phải** inter-rater agreement — không được báo cáo như vậy.
- Dữ liệu khảo sát: chỉ dùng số tổng hợp (41 người trả lời, 30 người chơi thường xuyên, 9/30 = 30% tin AI tự chốt). **Không đọc/dùng cột email (Câu 21).**
- Ảnh Facebook không đưa vào hình minh họa (vướng bản quyền); chỉ dùng ảnh Roboflow (ghi nguồn) hoặc ảnh nhóm tự chụp.

## 6. Quy trình làm một bài

1. **Chốt 1 RQ** và phạm vi; phần ngoài RQ chỉ nhắc 1 câu ở hướng phát triển.
2. **Kiểm kê số liệu thật** đang có cho RQ đó; đo bổ sung nếu thiếu (không bịa).
3. **Dàn ý theo 5 trang**: intro ~0,75 · related ~0,5 · method ~1 · data & design ~1 · results ~1,25 · discussion ~0,5.
4. **Viết nguồn Markdown** (`paper-en.md`, cú pháp ở mục 7) — chỗ nhóm phải viết/duyệt đánh dấu `[NHÓM VIẾT: gợi ý]` (tô vàng trong Word).
5. **Vẽ hình** bằng script (SVG → PNG 600 dpi), ít chữ, vừa 1 cột.
6. **Tra và kiểm tài liệu** trên trang gốc (ACL Anthology, NeurIPS, ICLR/OpenReview, arXiv, DOI…), ≤ 15, ưu tiên 2024–2026.
7. **Dựng Word → xuất PDF → render PNG → xem từng trang**, đếm trang ≤ 5.
8. **Soát số liệu và câu chữ** (mục 4, 5), rồi đưa nhóm duyệt. Không commit khi chưa được đồng ý.

## 7. Công cụ dựng file (đã có sẵn, dùng lại được)

### 7.1 Cú pháp nguồn `paper-en.md` (đọc bởi `ai-notes/nckh-paper/build-paper.mjs`)

```
% dòng bắt đầu "% " là ghi chú, không in
TITLE: ...
AUTHORS: A, B, and C
FOOTNOTE: phần 1 || phần 2 || phần 3     (tùy chọn; bỏ dòng này thì không có chú thích trang 1)
ABSTRACT: ...
IMPACT: ...
KEYWORDS: a, b, c

# INTRODUCTION              → tiêu đề mục La Mã, small caps (chữ cái đầu mục I tự thành drop cap)
## Data Collection          → tiểu mục A., B. in nghiêng
FIGURE: đường/dẫn.png | 3.5 | Fig. 1. Chú thích.          (3.5 = rộng inch)
TABLE: TABLE I | TIÊU ĐỀ | 34,14,26,26                    (tỉ lệ % độ rộng cột; ngay sau là bảng Markdown)
EQUATION: công thức | 1
- gạch đầu dòng / 1. đánh số
[1] Tài liệu tham khảo...
[NHÓM VIẾT: ...] hoặc [PENDING: ...]  → tô vàng trong Word
```

Builder tự lo: header trang đầu/chẵn/lẻ kiểu IEEE, abstract ở cột trái, xóa trang trắng, drop cap.

### 7.2 Lệnh

```bash
node ai-notes/nckh-paper/build-paper.mjs
```

Xuất PDF và đếm trang (gọi bằng công cụ PowerShell, không dùng `powershell -Command` vì bị chặn execution policy):

```powershell
$w = New-Object -ComObject Word.Application; $w.Visible = $false; $d = $w.Documents.Open("D:\KhoaLuanTN\docs\thesis\nckh\paper\Paper-IEEE-draft.docx", $false, $true); $d.SaveAs2("D:\KhoaLuanTN\ai-notes\nckh-paper\paper-preview.pdf", 17); $d.ComputeStatistics(2); $d.Close($false); $w.Quit()
& "D:\KhoaLuanTN\ai-notes\thesis-build\pdf2png.ps1" -Pdf "D:\KhoaLuanTN\ai-notes\nckh-paper\paper-preview.pdf" -OutDir "D:\KhoaLuanTN\ai-notes\nckh-paper\preview" -Pages 1,2,3,4,5 -Width 1100
```

Bài mới: copy `build-paper.mjs` và đổi hằng số `SRC`/`OUT` (dòng 13–14), không sửa đè bài 1. Lưu ý: `ai-notes/` không vào git, nên bộ dựng và script hình chỉ có trên máy này.

### 7.3 Hình

- Script mẫu: `ai-notes/nckh-paper/fig1-vertical.mjs` (sơ đồ pipeline dọc), `ai-notes/nckh-paper/make-figs.mjs` (reliability diagram, biểu đồ cột). Vẽ SVG đơn vị point, xuất PNG bằng `sharp` density 600.
- Kiểu sơ đồ nhóm thích: chia **dải giai đoạn** (1 Read / 2 Check / 3 Confirm / 4 Finalize), mỗi hộp có **nhãn nhỏ MODEL / CODE / HUMAN** ở góc trái trên, mũi tên có chữ ngắn, có chú giải. Màu: model `#e8f1fc`/`#2a78d6`, code `#f1f0ec`/`#52514e`, người `#fdf0e6`/`#b8521f`. Phần ngoài phạm vi vẽ hộp viền đứt "(not tested)".
- Rộng 252 pt (= 3,5 in, 1 cột), chữ 6–7 pt trong SVG.

## 8. Tài liệu tham khảo đã kiểm (dùng lại được)

Đã kiểm trên trang gốc ngày 12/11/2026:

1. Gemini Team, Google, "Gemini 2.5: Pushing the frontier with advanced reasoning, multimodality, long context, and next generation agentic capabilities," 2025, arXiv:2507.06261.
2. Meta AI, "The Llama 4 herd: The beginning of a new era of natively multimodal AI innovation," Apr. 5, 2025. https://ai.meta.com/blog/llama-4-multimodal-intelligence/
3. Y. Liu et al., "OCRBench: On the hidden mystery of OCR in large multimodal models," Sci. China Inf. Sci., vol. 67, no. 12, Dec. 2024, doi: 10.1007/s11432-024-4235-6.
4. L. Fu et al., "OCRBench v2…," NeurIPS 2025 (Datasets and Benchmarks Track).
5. C. Guntuboina, A. Porwal, P. Jain, and H. Shingrakhia, "Deep learning based automated sports video summarization using YOLO," ELCVIA, vol. 20, no. 1, pp. 99–116, 2021, doi: 10.5565/rev/elcvia.1286.
6. M. Xiong et al., "Can LLMs express their uncertainty?…," ICLR 2024.
7. J. Geng et al., "A survey of confidence estimation and calibration in large language models," NAACL-HLT 2024, pp. 6577–6595, doi: 10.18653/v1/2024.naacl-long.366.
8. T. Groot and M. Valdenegro-Toro, "Overconfidence is key…," TrustNLP 2024, pp. 145–171.
9. W. Xuan, Q. Zeng, H. Qi, J. Wang, and N. Yokoya, "Seeing is believing, but how much?…," EMNLP 2025, pp. 1408–1450, doi: 10.18653/v1/2025.emnlp-main.74.
10. C. Guo et al., "On calibration of modern neural networks," ICML 2017, pp. 1321–1330 (nền tảng ECE).
11. B. Wen et al., "Know your limits: A survey of abstention in large language models," TACL, vol. 13, pp. 529–556, 2025, doi: 10.1162/tacl_a_00754.
12. Roboflow Universe, badminton match scoreboard video frames, CC BY 4.0 (chưa có tên/link thật).
13. E. B. Wilson, "Probable inference…," JASA, vol. 22, no. 158, pp. 209–212, 1927 (khoảng Wilson).

Bản đầy đủ đúng định dạng: mục REFERENCES trong `docs/thesis/nckh/paper/paper-en.md`. Bài về RAG sẽ cần thêm tài liệu RAG/LLM-as-judge mới — phải tra và kiểm lại từng tài liệu, không lấy từ trí nhớ.

## 9. Tài sản cho bài mới

### 9.1 Bài 1 (đọc ảnh + phân tầng) — đã viết

- Nguồn: `docs/thesis/nckh/paper/paper-en.md`, Word: `Paper-IEEE-draft.docx` (4 trang), hình: `docs/thesis/nckh/paper/fig/`.
- Số chính: 59 ảnh thật (32 internet + 27 Roboflow); đọc đúng toàn bộ 64,4% [51,7–75,4]; Gemini 30/40 vs Llama 8/19 (Fisher p = 0,020); AUROC 0,43, ECE 0,306; ngưỡng ≥ 0,95 tự chốt 55 ảnh, 19 sai; phân tầng xanh 36 ảnh, 7 sai (80,6%); 52/59 (88,1%) không bị chốt sai; 6/7 lỗi lọt là thiếu ván.
- Bản 7 trang cũ có cả RAG: `ai-notes/nckh-paper/paper-en.before-short.md`.

### 9.2 Ứng viên bài 2: tầng 2 RAG phán quyết tạm tranh chấp kết quả trận — đã đo, chưa viết

- Kết quả: `docs/thesis/nckh/ket-qua-do-rag.md`; thiết kế + đáp án 24 ca (nhóm đã duyệt): `docs/thesis/nckh/do-rag-tang-2-dap-an.md`; dữ liệu và script: `ai-notes/eval/rag/` (`cases.json` SHA-256 `ff3b3abe…99ab`, `run.ts`, `analyze.mjs`, `results.jsonl`).
- Số chính: ca rõ ràng công bố đúng **RAG 13/16 · 12/16** so với **không RAG 3/16 · 2/16** (McNemar p = 0,006 cả hai lượt); ablation chỉ luật (bỏ ca mẫu) 1/16 và **7/24 công bố có hại**; không điều kiện nào công bố sai bên thắng; chuyển Admin RAG 9/24 · 8/24 vs không RAG 21/24 · 22/24.
- Hạn chế phải ghi: 24 ca **tổng hợp** (không phải tranh chấp thật); rag-rules chỉ 1 lượt do hết quota; độ trung thực trích dẫn **chưa chấm** (nhóm chấp nhận bỏ qua); mô hình Groq `gpt-oss-120b`.
- RQ gợi ý (chỉ 1): *Có truy hồi luật và ca mẫu thì mô hình ngôn ngữ có công bố đúng được nhiều ca tranh chấp rõ ràng hơn mà không tăng công bố có hại không?*
- Muốn chạy lại cần hạ tầng local (`npm run infra:up`), KB trong PostgreSQL và API key trong `.env` ở gốc repo (nhóm tự đặt key; Claude không tự lấy key).

### 9.3 Nguồn khác trong repo

- Thiết kế AI kết quả trận: `docs/architecture/result-ocr-tech-design.md`, spec `docs/product/specs/result-ocr-autoconfirm.md`, use case `docs/product/use-cases/UC-RA-01-khai-ket-qua-bang-anh.md`.
- Code: `packages/ai` (chuỗi VLM, prompt), `services/matchmaking-service/src/domain/confidence.ts` (hàm phân tầng).
- Chuẩn bị bài IEEE chi tiết (template, câu hỏi hội đồng): `docs/thesis/nckh/chuan-bi-bai-bao-ieee.md`.

## 10. Checklist trước khi gửi thầy

- [ ] ≤ 5 trang (đếm bằng Word), 1 RQ, câu RQ xuất hiện ở Introduction và được trả lời rõ ở Results.
- [ ] ≤ 15 tài liệu, đã kiểm từng cái trên trang gốc, đánh số theo thứ tự xuất hiện, mọi tài liệu đều được trích.
- [ ] Hình vừa 1 cột, ít chữ, 600 dpi; mỗi hình/bảng có đoạn giải thích bên dưới do nhóm duyệt.
- [ ] Bảng ≤ 4 cột, đơn giản.
- [ ] Mục dữ liệu và thiết kế: nguồn, số lượng, tiêu chí chọn, cách tạo ground truth, cách chạy, ngày chạy, tín hiệu bật/tắt, thước đo, baseline, thống kê.
- [ ] Mọi con số khớp script; abstract/impact khớp bảng.
- [ ] Hạn chế ghi đủ (mục 5).
- [ ] Không còn `[NHÓM VIẾT]`/`[PENDING]`; không có chú thích trang 1; viết tắt định nghĩa lần đầu.
- [ ] Không commit khi nhóm chưa đồng ý.

## 11. Câu mở đầu gợi ý cho chat mới

> Đọc `docs/thesis/nckh/huong-dan-viet-bai-nckh.md` trước. Tôi muốn viết bài NCKH thứ hai về [đề tài, vd tầng 2 RAG phán quyết tranh chấp kết quả trận], theo đúng quy tắc của thầy và giọng văn trong file. Hỏi tôi chọn RQ và phạm vi trước khi viết; chỗ giải thích hình/bảng cứ soạn nháp rồi liệt kê ra chat để tôi duyệt.
