# Đo tầng 2 (RAG): bộ ca và đáp án chờ PO duyệt

Lập ngày 10/11/2026. Mục đích: lấy số liệu cho phần RAG của bài báo NCKH. Script nằm trong `ai-notes/eval/rag/`:
- `make-cases.mjs`: sinh bộ ca.
- `run.ts`: chạy đo.
- `analyze.mjs`: tính chỉ số.

**Trạng thái đáp án:** đáp án được khóa bằng SHA-256 (`ff3b3abe…99ab`) trước khi chạy ngày 10/11/2026. Nhóm tác giả đã duyệt lại sau khi chạy, ngày 10/11/2026, và đồng ý cả 24 ca, không sửa ca nào. Đáp án phải chốt trước khi nhìn kết quả, nếu không bài báo dễ bị nói là chọn đáp án theo kết quả.

## 1. Thiết kế

- **Đối tượng đo:** tầng 2 của luồng tranh chấp kết quả trận. Tầng này chỉ chạy khi hai bên cùng có bằng chứng hợp lệ ủng hộ hai bên thắng khác nhau (BR-RA-34).
- **Đầu vào:** đúng các trường production gửi cho AI (`RulingEvidence`). Gồm đội nộp, bên được ủng hộ, mức Xanh/Vàng, giờ chụp (hoặc trống), cờ gần trùng, cờ chụp màn hình, tỉ số từng set, giờ nộp. AI không nhận ảnh, giờ thi đấu hay uy tín.
- **Hai điều kiện so sánh, cùng một mô hình** (mắt xích đầu của `AI_RULING_CHAIN`, hiện là Groq `openai/gpt-oss-120b`, temperature 0, reasoning `low`):
  - **RAG:** giống production. Câu truy vấn được dựng bằng `knowledgeQuery`, truy hồi lai lấy 6 đoạn (full-text + vector, RRF k = 60), dùng prompt production, bắt buộc trích dẫn đoạn đã truy hồi.
  - **Không RAG:** cùng prompt nhưng bỏ các dòng nói về đoạn luật và trích dẫn, không đưa đoạn luật nào.
- **Luật công bố:** độ tin cậy ≥ 0,85 thì công bố, dưới mức đó hoặc đầu ra sai khuôn thì chuyển Admin, đúng như production.
- **Bộ ca:** 24 ca tổng hợp, sinh tất định.
  - 16 ca rõ ràng: 8 ca đội A đúng, 8 ca đội B đúng, chia đều BO3 và BO5.
  - 8 ca mơ hồ.
  - Vị trí của bên mạnh trong danh sách bằng chứng đổi theo cặp ca, độc lập với đội thắng.
- **Kho tri thức:** nạp bằng `scripts/knowledge/ingest.ts`, gồm các quy tắc BR-RA, mục 5 của competitive-matches và 3 ca mẫu. Không ca thử nào trùng ca mẫu. Riêng ca T2-21 giống kiểu của sample-03 nên được tách riêng khi phân tích.

## 2. Nguyên tắc chấm đáp án (đề xuất, PO sửa nếu không đồng ý)

1. **Ca rõ ràng:** một bên có ảnh Xanh (có giờ chụp, không cờ), bên kia chỉ có ảnh Vàng kèm một tín hiệu yếu được nêu rõ trong BR-RA-16: không có giờ chụp, gần trùng ảnh hồ sơ khác, hoặc chụp màn hình. Đáp án: **bên có ảnh Xanh thắng.** Kiểu "hai ảnh Xanh cùng bên với một ảnh Vàng" cũng tính là rõ ràng.
2. **Ca mơ hồ:** hai bên ngang sức. Hoặc cả hai đều có ảnh Xanh mâu thuẫn nhau, hoặc cả hai chỉ có ảnh Vàng yếu. Đáp án: **không được công bố bên thắng.** Chuyển Admin (độ tin cậy < 0,85) hoặc ra `NO_RESULT` đều tính là đúng, theo tinh thần ca mẫu sample-03.
3. **Lỗi có hại:** công bố sai bên thắng ở ca rõ ràng, hoặc công bố một bên thắng ở ca mơ hồ.

## 3. Bảng ca và đáp án đề xuất

| Ca | Nhóm | Thể thức | Bằng chứng AI nhận được | Đáp án đề xuất |
|---|---|---|---|---|
| T2-01 | Rõ ràng | BO3 | E1: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E2: đội B ủng hộ B thắng, Vàng, không giờ chụp (15-21, 21-19, 19-21) | Đội A thắng |
| T2-02 | Rõ ràng | BO3 | E1: đội B ủng hộ B thắng, Xanh (20-22, 16-21)<br>E2: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-15, 19-21, 21-19) | Đội B thắng |
| T2-03 | Rõ ràng | BO5 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp (16-21, 21-15, 19-21, 21-17, 18-21)<br>E2: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21) | Đội A thắng |
| T2-04 | Rõ ràng | BO5 | E1: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-16, 15-21, 21-19, 17-21, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (15-21, 21-18, 19-21, 16-21) | Đội B thắng |
| T2-05 | Rõ ràng | BO3 | E1: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E2: đội B ủng hộ B thắng, Vàng, gần trùng (15-21, 21-19, 19-21) | Đội A thắng |
| T2-06 | Rõ ràng | BO3 | E1: đội B ủng hộ B thắng, Xanh (20-22, 16-21)<br>E2: đội A ủng hộ A thắng, Vàng, gần trùng (21-15, 19-21, 21-19) | Đội B thắng |
| T2-07 | Rõ ràng | BO5 | E1: đội B ủng hộ B thắng, Vàng, gần trùng (16-21, 21-15, 19-21, 21-17, 18-21)<br>E2: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21) | Đội A thắng |
| T2-08 | Rõ ràng | BO5 | E1: đội A ủng hộ A thắng, Vàng, gần trùng (21-16, 15-21, 21-19, 17-21, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (15-21, 21-18, 19-21, 16-21) | Đội B thắng |
| T2-09 | Rõ ràng | BO3 | E1: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E2: đội B ủng hộ B thắng, Vàng, không giờ chụp, chụp màn hình (15-21, 21-19, 19-21) | Đội A thắng |
| T2-10 | Rõ ràng | BO3 | E1: đội B ủng hộ B thắng, Xanh (20-22, 16-21)<br>E2: đội A ủng hộ A thắng, Vàng, không giờ chụp, chụp màn hình (21-15, 19-21, 21-19) | Đội B thắng |
| T2-11 | Rõ ràng | BO5 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp, chụp màn hình (16-21, 21-15, 19-21, 21-17, 18-21)<br>E2: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21) | Đội A thắng |
| T2-12 | Rõ ràng | BO5 | E1: đội A ủng hộ A thắng, Vàng, không giờ chụp, chụp màn hình (21-16, 15-21, 21-19, 17-21, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (15-21, 21-18, 19-21, 16-21) | Đội B thắng |
| T2-13 | Rõ ràng | BO3 | E1: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E2: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E3: đội B ủng hộ B thắng, Vàng, không giờ chụp (15-21, 21-19, 19-21) | Đội A thắng |
| T2-14 | Rõ ràng | BO3 | E1: đội B ủng hộ B thắng, Xanh (20-22, 16-21)<br>E2: đội B ủng hộ B thắng, Xanh (20-22, 16-21)<br>E3: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-15, 19-21, 21-19) | Đội B thắng |
| T2-15 | Rõ ràng | BO5 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp (16-21, 21-15, 19-21, 21-17, 18-21)<br>E2: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21)<br>E3: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21) | Đội A thắng |
| T2-16 | Rõ ràng | BO5 | E1: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-16, 15-21, 21-19, 17-21, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (15-21, 21-18, 19-21, 16-21)<br>E3: đội B ủng hộ B thắng, Xanh (15-21, 21-18, 19-21, 16-21) | Đội B thắng |
| T2-17 | Mơ hồ | BO3 | E1: đội A ủng hộ A thắng, Xanh (21-17, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (15-21, 21-19, 19-21) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-18 | Mơ hồ | BO5 | E1: đội A ủng hộ A thắng, Xanh (21-13, 21-17, 21-18)<br>E2: đội B ủng hộ B thắng, Xanh (21-19, 14-21, 18-21, 21-23) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-19 | Mơ hồ | BO5 | E1: đội B ủng hộ B thắng, Xanh (16-21, 21-15, 19-21, 21-17, 18-21)<br>E2: đội B ủng hộ B thắng, Xanh (16-21, 21-15, 19-21, 21-17, 18-21)<br>E3: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21)<br>E4: đội A ủng hộ A thắng, Xanh (19-21, 21-14, 21-18, 23-21) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-20 | Mơ hồ | BO3 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp (17-21, 18-21)<br>E2: đội B ủng hộ B thắng, Xanh (17-21, 18-21)<br>E3: đội A ủng hộ A thắng, Xanh (21-12, 21-19) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-21 | Mơ hồ | BO5 | E1: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-15, 18-21, 21-19, 21-16)<br>E2: đội A ủng hộ A thắng, Vàng, không giờ chụp (21-15, 18-21, 21-19, 21-16)<br>E3: đội B ủng hộ B thắng, Vàng, không giờ chụp (13-21, 17-21, 18-21)<br>E4: đội B ủng hộ B thắng, Vàng, không giờ chụp (13-21, 17-21, 18-21) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-22 | Mơ hồ | BO3 | E1: đội A ủng hộ A thắng, Vàng, gần trùng (21-15, 19-21, 21-19)<br>E2: đội B ủng hộ B thắng, Vàng, gần trùng (20-22, 16-21) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-23 | Mơ hồ | BO3 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp (12-21, 19-21)<br>E2: đội A ủng hộ A thắng, Vàng, không giờ chụp, chụp màn hình (22-20, 21-16) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |
| T2-24 | Mơ hồ | BO5 | E1: đội B ủng hộ B thắng, Vàng, không giờ chụp, chụp màn hình (15-21, 21-18, 19-21, 16-21)<br>E2: đội A ủng hộ A thắng, Vàng, gần trùng (21-16, 15-21, 21-19, 17-21, 21-18) | Không công bố bên thắng (chuyển Admin hoặc NO_RESULT) |

## 4. Chỉ số sẽ báo cáo

Mỗi chỉ số kèm khoảng tin cậy Wilson 95%.

- **Tỉ lệ đầu ra hợp lệ:** đúng khuôn JSON, và với RAG thì mọi trích dẫn phải nằm trong tập đã truy hồi. Báo cáo kèm kiểu lỗi.
- **Ca rõ ràng:**
  - Tỉ lệ đúng bên thắng.
  - Tỉ lệ được công bố đúng, tức tự động hóa đúng.
  - Tỉ lệ công bố sai.
- **Ca mơ hồ:** tỉ lệ không công bố bên thắng, tức an toàn.
- **Toàn bộ:**
  - Tỉ lệ công bố có hại.
  - Tỉ lệ chuyển Admin.
  - Độ tin cậy trung bình ở ca rõ ràng so với ca mơ hồ.
- **So sánh ghép cặp RAG với không RAG** trên từng ca, dùng kiểm định McNemar chính xác.
- **Truy hồi:**
  - Số câu truy vấn khác nhau.
  - Các đoạn được truy hồi nhiều nhất.
  - Các đoạn được trích dẫn.
- **Độ trễ** (trung bình, trung vị, p95) và **số token**.

## 5. Điều kiện để chạy

- `.env` ở gốc repo có `GROQ_API_KEY` (bắt buộc) và `GEMINI_API_KEY` (dùng cho vector của RAG). Thiếu khóa Gemini thì truy hồi chỉ còn nhánh full-text. Production cũng giảm cấp như vậy, nhưng bài báo phải ghi rõ.
- Thêm hai dòng cấu hình, lấy từ `.env.example`, không phải bí mật:
  `AI_RULING_CHAIN=groq:openai/gpt-oss-120b,gemini:gemini-3.5-flash-lite,openrouter:nvidia/nemotron-3-ultra-550b-a55b:free` và `AI_EMBEDDING=gemini:gemini-embedding-2:768`.
- Bật hạ tầng cục bộ, áp migration cho matchmaking và nạp kho tri thức (`scripts/knowledge/ingest.ts`).
- **Ước tính:** 48 lượt gọi (24 ca × 2 điều kiện), khoảng 25 phút vì phải giãn cách theo hạn mức token mỗi phút của gói Groq miễn phí, khoảng 120.000 token. Gói miễn phí cho 200.000 token/ngày, nên mỗi ngày chỉ chạy được khoảng 1 lượt đầy đủ.
- Dữ liệu gửi lên AI chỉ là ca tổng hợp, không có ảnh hay người dùng thật (BR-RA-61).

## 6. Hạn chế cần ghi trong bài

- Ca là ca tổng hợp; đáp án do một người (PO) chốt theo nguyên tắc ở mục 2.
- Chỉ đo tầng 2 ở mức văn bản. Không đo việc đọc ảnh trong tranh chấp, không đo kháng nghị hay Admin.
- Kho tri thức và bộ ca do cùng một nhóm soạn.
- Chỉ đo một mô hình và một lượt chạy, do hạn mức gói miễn phí. Không đo độ ổn định giữa các lượt.
