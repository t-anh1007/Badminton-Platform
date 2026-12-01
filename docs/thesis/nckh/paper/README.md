# Bài báo NCKH (IEEE, short paper) — bản theo góp ý của thầy ngày 12/11/2026

- File Word: `Paper-IEEE-draft.docx` (Letter, 2 cột, 4 trang, đã có đủ 7 đoạn giải thích; đã bỏ chú thích trang 1 theo góp ý).
- Nguồn nội dung: `paper-en.md` → dựng lại bằng `node ai-notes/nckh-paper/build-paper.mjs`. Không sửa thẳng file Word.
- Hình: `fig/fig1-pipeline-vertical.png` (vẽ bằng `ai-notes/nckh-paper/fig1-vertical.mjs`, kiểu giống hình ngang cũ; bản tối giản trước: `fig1-vertical.minimal.mjs`), `fig/fig2-reliability.png`.
- Bản 7 trang trước (2 thực nghiệm, có RAG): `ai-notes/nckh-paper/paper-en.before-short.md`. Kết quả đo RAG vẫn giữ ở `../ket-qua-do-rag.md` để dùng cho bài sau.

## Đã làm theo góp ý

| Góp ý | Đã làm |
|---|---|
| Short paper, tối đa 5 trang | 4 trang + chỗ cho nhóm viết |
| 1 RQ | Còn 1 RQ: phân tầng có chọn ảnh an toàn hơn ngưỡng độ tin cậy không (59 ảnh thật). Bỏ thực nghiệm RAG khỏi bài; tiêu đề bỏ cụm "Retrieval-Augmented Reasoning"; RAG chỉ nhắc 1 câu ở hướng phát triển |
| ≤ 15 tài liệu, mới, đúng | 13 tài liệu, 9 tài liệu từ 2024–2025; đã kiểm trên trang gốc (ACL Anthology, NeurIPS, TACL, arXiv, ELCVIA). Giữ 2 tài liệu nền: Guo 2017 (ECE), Wilson 1927 (khoảng tin cậy) |
| Hình ít chữ, xếp dọc | Hình 1 vẽ lại dạng dọc 1 cột theo 4 giai đoạn, nhãn MODEL/CODE/HUMAN như hình ngang cũ; bỏ hình ngưỡng và hình RAG |
| Bảng đơn giản | 4 bảng, mỗi bảng 3–4 cột |
| Giải thích dưới hình/bảng do HUMAN viết | Đã viết nháp 7 đoạn (13/11/2026) để nhóm duyệt, sửa lại theo lời mình |
| Mô tả kỹ dữ liệu và thiết kế | Mục IV mới: thu thập dữ liệu, ground truth, cách chạy, tín hiệu bật/tắt, thước đo và baseline |

## 7 đoạn giải thích (nháp, chờ nhóm duyệt)

Dưới Hình 1, dưới Bảng I, tiêu chí chọn 59/112 ảnh (mục IV-A), dưới Bảng II, Hình 2, Bảng III, Bảng IV. Nhóm nên đọc và chỉnh lại theo giọng của mình.

## Lưu ý trung thực

- PO chấm trên trang đặt ảnh cạnh kết quả AI đọc (không phải chấm mù); bài đã ghi đúng.
- Tài liệu [12] (Roboflow) chưa có tên/tác giả/link thật; nên bổ sung khi tìm lại được (giấy phép CC BY 4.0).
