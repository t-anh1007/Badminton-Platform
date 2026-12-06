# Bài báo NCKH (IEEE, short paper) — bản sửa theo phản biện vòng 1 (03/12/2026)

- File Word: `Paper-IEEE-draft.docx` (Letter, 2 cột, 5 trang).
- Nguồn nội dung: `paper-en.md` → dựng lại bằng `node ai-notes/nckh-paper/build-paper.mjs`. Không sửa thẳng file Word.
- Hình: `fig/fig1-pipeline-vertical.png` (vẽ bằng `ai-notes/nckh-paper/fig1-vertical.mjs`), `fig/fig2-reliability.png` (vẽ lại bằng `ai-notes/nckh-paper/make-figs.mjs` từ lần chạy 01/12: hai model đọc cùng 59 ảnh).
- Số liệu và script: `ai-notes/eval/paper-v2/` (tổng hợp ở `tong-hop-full.md`, phân xử nhãn ở `adjudication.md`).
- Xem trước PDF: `ai-notes/nckh-paper/paper-preview.pdf` (xuất bằng Word); ảnh từng trang bằng `ai-notes/nckh-paper/pdf-to-png.ps1`.

## Đã làm theo phản biện C

| Góp ý | Trong bài |
|---|---|
| Ground truth một người gán | IV-B: tác giả 2 gán mù 39 ảnh (mỗi trận 1 ảnh) và cả 53 khung Set B; khớp 19/21 ảnh tập A và 53/53 khung sau quy ước; κ đúng/sai = 1,00 |
| 27 ảnh từ 4 trận, không độc lập | Mọi CI bootstrap theo trận; Set C 18 trận độc lập; Bảng I ghi số trận |
| Hai model đọc khác tập ảnh | IV-C: chạy lại 01/12, mỗi model đọc cả 130 ảnh; McNemar (V-A) |
| Tín hiệu production bị tắt | IV-C: bật SHA-256 + dHash; V-E: phép thử gửi lại ảnh, kiểm EXIF 5 kịch bản |
| Đánh giá luồng phản đối | V-E: mô phỏng phản đối, độ nhạy theo tỉ lệ phản đối |
| Ngưỡng trên tập giữ riêng | III-D: tier cố định từ 21/10; Set B 53 khung; chọn ngưỡng baseline theo trận khác (V-C) |
| Tập mẫu nhỏ | 59 → 130 ảnh, 39 trận (Bảng I, Bảng IV) |
| Tài liệu bảng điểm thể thao, human-in-the-loop tài chính | [6] MediaEval 2023, [12] learning-to-defer trong duyệt gian lận |

## Còn chờ (tô vàng trong bài)

- Không còn chỗ tô vàng. [13] bộ Roboflow 80 khung (Aadya, frame, frame1, frame2) không tìm lại được link gốc → PO chọn ghi nguồn chung, không link (03/12/2026); nếu Tuấn Anh tìm lại được thì bổ sung. [14] bộ jerrys-workspace-ydtnd cho 2 khung m01, m02 của Set C. Bài 15 tài liệu.

## Rà soát 03/12/2026

- Đối chiếu lại mọi số trong bài với `res-*.json`, `tier-*.json`, `ket-qua-v2-*.txt`, `appeal-sim.mjs`, `exif-test.json`: khớp (CI tổng 3–16 dao động 16/17 theo seed bootstrap).
- Khảo sát đổi sang bản 19/11 (50 phản hồi, 14/37 = 37,8%) cho khớp khóa luận.
- Tài liệu: [3] thêm Art. no. 220102, [5] sửa tên bài theo Crossref, [9] thêm DOI.
- Phương trình dùng `X_{...}` để in chỉ số dưới (bộ dựng đã hỗ trợ).

## Lưu ý trung thực

- Nhãn tập A của tác giả 1 không chấm mù (trang chấm có hiện kết quả AI); bài đã ghi rõ.
- Nhãn của lần đọc bằng máy (Claude) chỉ dùng để rà soát; bài ghi là "machine-assisted cross-check".
- Lần chạy 09/11 (model chia theo quota) chỉ nhắc một câu ở IV-C.
