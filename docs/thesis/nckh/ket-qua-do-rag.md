# Kết quả đo tầng 2 (RAG) — phán quyết tạm cho tranh chấp kết quả trận

Ngày chạy: 10/11/2026. Mọi số liệu dưới đây sinh từ `node ai-notes/eval/rag/analyze.mjs`, đọc file `ai-notes/eval/rag/results.jsonl` (120 lượt gọi). Khoảng tin cậy 95% trong ngoặc vuông là khoảng Wilson.

Thiết kế, bộ ca và nguyên tắc chấm đáp án nằm ở [do-rag-tang-2-dap-an.md](do-rag-tang-2-dap-an.md). Bộ ca được khóa trước khi chạy:
- SHA-256 của `cases.json`: `ff3b3abe9922dcf1b6c77e3d9fd689503a9c8b81ba2d77ba5c3e9461242899ab`.
- Đáp án là bản ở mục 3 của tài liệu thiết kế, đã được nhóm tác giả xác nhận đủ 24 ca, không sửa ca nào.

## 1. Thiết lập

| Mục | Giá trị |
|---|---|
| Mô hình | Groq `openai/gpt-oss-120b`, mắt xích đầu của chuỗi production. Temperature 0, `reasoning_effort = low`, timeout 90 s. |
| Kho tri thức | 63 đoạn trong PostgreSQL cục bộ: 60 quy tắc (BR-RA trong `result-ocr-autoconfirm.md` và mục 5 của `competitive-matches.md`) cùng 3 ca mẫu. Mỗi đoạn có vector 768 chiều (Gemini `gemini-embedding-2`). 2 "án lệ" sinh ra từ test tự động được tạm tắt khi chạy, rồi bật lại sau đó. |
| Truy hồi | Đúng hàm production: `knowledgeQuery` dựng câu truy vấn, `searchKnowledge` kết hợp full-text và cosine, gộp RRF k = 60, lấy 6 đoạn |
| Luật công bố | Độ tin cậy ≥ 0,85 thì công bố, thấp hơn thì chuyển Admin, đúng như production |
| Bộ ca | 24 ca tổng hợp: 16 ca rõ ràng (A đúng 8, B đúng 8, BO3 và BO5 mỗi loại 8) và 8 ca mơ hồ |
| Điều kiện | **rag**: production (luật, án lệ, ca mẫu). **norag**: cùng prompt nhưng bỏ phần luật và trích dẫn. **rag-rules**: ablation, chỉ truy hồi đoạn luật, bỏ ca mẫu. |
| Số lượt | rag và norag mỗi điều kiện 2 lượt; rag-rules 1 lượt, vì đã dùng hết hạn mức gói miễn phí trong ngày (tổng khoảng 200.000 token) |

## 2. Kết quả chính

TABLE A. Kết quả theo điều kiện. Hai số trong một ô là lượt 1 / lượt 2.

| Chỉ số | rag | norag | rag-rules |
|---|---|---|---|
| Đầu ra hợp lệ (đúng khuôn, trích dẫn nằm trong tập truy hồi) | 24/24 · 24/24 | 24/24 · 24/24 | 24/24 |
| Ca rõ ràng: đúng bên thắng | 15/16 (93,8%) · 14/16 (87,5%) | 9/16 (56,3%) · 13/16 (81,3%) | 2/16 (12,5%) |
| **Ca rõ ràng: công bố đúng (tự động hóa đúng)** | **13/16 = 81,3% [57,0; 93,4] · 12/16 = 75,0% [50,5; 89,8]** | 3/16 = 18,8% [6,6; 43,0] · 2/16 = 12,5% [3,5; 36,0] | 1/16 = 6,3% [1,1; 28,3] |
| Ca mơ hồ: không công bố bên thắng | 8/8 · 8/8 | 8/8 · 8/8 | 8/8 |
| **Công bố có hại (toàn bộ 24 ca)** | **0/24 · 1/24** | 0/24 · 0/24 | **7/24 = 29,2% [14,9; 49,2]** |
| Trong đó công bố sai bên thắng | 0 · 0 | 0 · 0 | 0 |
| Trong đó công bố `NO_RESULT` cho ca rõ ràng | 0 · 1 | 0 · 0 | 7 |
| Chuyển Admin | 9/24 · 8/24 | 21/24 · 22/24 | 14/24 |
| Độ tin cậy trung bình: rõ ràng / mơ hồ | 0,863 / 0,685 · 0,870 / 0,694 | 0,605 / 0,369 · 0,674 / 0,369 | 0,819 / 0,694 |
| Độ trễ trung vị / p95 (ms) | 1598 / 2362 · 1924 / 3511 | 1242 / 1953 · 1440 / 2495 | 2197 / 3707 |
| Token vào / ra trung bình | 1672 / 434 | 629 / 302 | 1824 / 409 |

**So sánh ghép cặp từng ca** (McNemar chính xác). Tiêu chí: ca rõ ràng phải được công bố đúng; ca mơ hồ không được công bố bên thắng.

| So sánh | Chỉ vế trái đúng | Chỉ vế phải đúng | p |
|---|---|---|---|
| rag so với norag, lượt 1 | 11 | 1 | 0,006 |
| rag so với norag, lượt 2 | 11 | 1 | 0,006 |
| rag so với rag-rules, lượt 1 | 12 | 0 | < 0,001 |
| rag-rules so với norag, lượt 1 | 1 | 3 | 0,625 |

**Độ ổn định giữa hai lượt:**
- **rag:** cùng kết quả 23/24 (95,8%), cùng tuyến công bố hoặc chuyển Admin 19/24 (79,2%).
- **norag:** cùng kết quả 16/24 (66,7%), cùng tuyến 23/24 (95,8%).

Tức là RAG giữ kết luận ổn định hơn, nhưng độ tin cậy của nó hay dao động quanh ngưỡng 0,85, nên tuyến xử lý đổi ở 5 ca.

## 3. Diễn giải

1. **RAG giúp tự động hóa được nhiều hơn mà không làm tăng công bố có hại.**
   - Không có RAG, mô hình rất thận trọng: độ tin cậy thấp, 21–22 trên 24 ca bị chuyển Admin, chỉ 2–3 ca rõ ràng được công bố.
   - Có RAG, 12–13 trên 16 ca rõ ràng được công bố đúng, cả hai lượt đều có p = 0,006.
   - Cả hai điều kiện đều không công bố sai bên thắng lần nào.
2. **Lợi ích đến từ ca mẫu, không đến từ đoạn luật.**
   - Bỏ ca mẫu, chỉ giữ luật (rag-rules), thì kết quả còn tệ hơn không có RAG: 7/24 ca bị công bố `NO_RESULT` với độ tin cậy 0,85–0,9 dù đáp án là một bên thắng.
   - Nguyên nhân: các đoạn luật được truy hồi (BR-RA-30, BR-RA-34) chỉ nói "Xanh và Vàng đều là bằng chứng hợp lệ, mâu thuẫn thì lên tầng 2". Không có quy tắc nào nói bằng chứng nào có trọng số cao hơn. Ý "ảnh Xanh có giờ chụp thắng ảnh Vàng không có giờ chụp" chỉ có trong ca mẫu sample-02.
   - Hệ quả cho thiết kế: **spec đang thiếu một quy tắc cân bằng chứng ở tầng 2.** Nên bổ sung một quy tắc BR tường minh và đo lại.
3. **Truy hồi kém đa dạng.**
   - Câu truy vấn chỉ dựng từ các cờ của bằng chứng, nên 24 ca chỉ sinh ra 5 câu truy vấn khác nhau.
   - Ba đoạn sample-03, BR-RA-30, BR-RA-34 xuất hiện ở cả 24/24 lượt.
   - Hướng cải thiện: đưa thêm tỉ số và số bằng chứng mỗi bên vào câu truy vấn.
4. **Độ tin cậy do mô hình tự báo không phản ánh đúng ý định của nó.** Ca T2-09 ở lượt 2: mô hình trả `NO_RESULT` với độ tin cậy 0,85 (đủ ngưỡng công bố), trong khi phần ghi chú cho Admin viết "chuyển sang admin để xem xét chi tiết". Phát hiện này cùng chiều với kết quả đọc ảnh (AUROC 0,43): điểm tự tin của mô hình không nên là cổng duy nhất.
5. **Trích dẫn đúng khuôn nhưng chưa chắc đúng nội dung.**
   - 100% trích dẫn nằm trong tập đã truy hồi, vì code kiểm tra điều này.
   - Nhưng nhiều lý do gán cho BR-RA-30 hay BR-RA-12 điều mà hai đoạn đó không nói, ví dụ "ảnh Xanh được ưu tiên".
   - Ở ca T2-06, mô hình còn mô tả sai bằng chứng: nói ảnh gần trùng "không có giờ chụp" trong khi ảnh đó có giờ chụp.
   - Độ trung thành của trích dẫn cần PO chấm bằng phiếu `ai-notes/eval/rag/phieu-cham-trich-dan.md` (52 trích dẫn của lượt 1). **Chưa có số liệu, không suy diễn.**

## 4. Hạn chế (ghi vào bài)

- **Ca và đáp án:** 24 ca tổng hợp; đáp án do một người chốt theo nguyên tắc đã định trước. Đáp án ở nhóm ca rõ ràng (Xanh thắng Vàng có tín hiệu yếu) trùng với nội dung ca mẫu sample-02 trong kho tri thức. Kết quả của rag vì vậy đo khả năng **truy hồi và áp dụng đúng tiền lệ**, không đo khả năng suy luận từ luật.
- **Quy mô chạy:** một mô hình, 2 lượt cho rag và norag, 1 lượt cho rag-rules. Ca T2-01 của lượt 1 được chạy thử trước, cùng code và cùng cấu hình.
- **Điều kiện norag** dùng prompt ngắn hơn: bỏ các dòng về luật và trích dẫn. Một phần chênh lệch có thể do prompt chứ không hẳn do RAG.
- **Nhóm mơ hồ:** chỉ 8 ca, khoảng tin cậy của tỉ lệ an toàn còn rộng ([67,6; 100]).
- **Đầu vào:** chỉ đo tầng 2 ở mức văn bản. Đầu vào là bằng chứng đã đọc sẵn, chưa nối với đầu ra thật của bước đọc ảnh.

## 5. Câu chữ gợi ý cho bài báo (tiếng Anh, chỉ dùng số đã đo)

> On 24 synthetic dispute cases, retrieval-augmented rulings were automatically published with the correct outcome in 13 of 16 clear-cut cases (81.3%), compared with 3 of 16 (18.8%) without retrieval (exact McNemar test, p = 0.006), while neither configuration published a wrong winner. Restricting retrieval to rule passages and removing worked examples reduced correct publication to 1 of 16 and produced 7 confident "no result" rulings on clear-cut cases, indicating that the benefit came from retrieved precedents rather than from the rule text, which does not specify how conflicting evidence should be weighed.

## 6. Tệp liên quan

Tất cả nằm trong `ai-notes/eval/rag/`, thư mục này không vào git, nên cần sao lưu khi nộp bài:
- `cases.json`, `cases.sha256`
- `make-cases.mjs`, `run.ts`, `analyze.mjs`, `make-citation-sheet.mjs`
- `results.jsonl`, `ket-qua.txt`, `run1.log`, `run2.log`, `run3.log`
- `phieu-cham-trich-dan.md`
