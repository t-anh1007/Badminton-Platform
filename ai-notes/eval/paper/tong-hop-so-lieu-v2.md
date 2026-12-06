# Đối chiếu góp ý phản biện C → số liệu bổ sung

Số liệu chi tiết: `tong-hop.md` (mục ghi trong ngoặc).

| # | Góp ý của C | Đã làm | Kết quả chính |
|---|---|---|---|
| 1 | Ground truth chỉ một người gán | Người gán thứ hai là người (Trần Chí Tiến) gán mù 39 ảnh, mỗi trận 1 ảnh; phân xử ảnh lệch (mục 1, `adjudication.md`) | Trùng 37/39 ảnh (94,9%) sau quy ước; κ nhãn đúng/sai 1,00; sửa 2 nhãn |
| 2 | 27 ảnh từ 4 trận, ảnh không độc lập | CI cluster bootstrap theo trận; kiểm 1 ảnh/trận; thêm tập 18 trận độc lập (mục 5, 8) | Hiệu số lỗi lọt 13 [5; 24] không chứa 0 |
| 3 | Hai model đọc khác tập ảnh | Chạy lại cả hai model trên cùng ảnh ở 3 tập (mục 2, 8) | McNemar p = 0,0002 (59 ảnh), p = 0,0018 (53 khung) |
| 4 | Tín hiệu thời gian/ảnh trùng bị tắt | Bật SHA-256 + dHash thật (mục 6); kiểm chức năng EXIF 5 kịch bản (mục 9) | Bắt 59/59 ảnh gửi lại, 59/59 thu nhỏ; EXIF đúng 130/130 mọi kịch bản |
| 5 | Lỗi thiếu ván lọt tier, cần đánh giá luồng phản đối | Mô phỏng cửa sổ phản đối, độ nhạy theo xác suất phản đối p (mục 7, 10) | Gemini: lỗi còn lại tier 4–9 so với conf 8–18 với mọi p; không lỗi nào đổi bên thắng |
| 6 | Ngưỡng chỉnh trên tập đánh giá | Tier cố định trong code từ 21/10 (commit 73c74ab/e58727e) trước thí nghiệm; tập giữ riêng 53 khung; LOMO cho baseline (mục 4, 8) | Tập giữ riêng: tier 1 lỗi lọt / 39 so với 3 / 50 |
| 7 | Tập mẫu nhỏ | 59 → 130 ảnh, 39 trận khác nhau (tập C cùng 4 trận với tập A/B), thêm trận phong trào và chuyên nghiệp VN (mục 8) | Tier giảm lỗi lọt ở cả 4 tập; tổng 18 → 9 |
| 8 | Tài liệu tham khảo thiếu | Bổ sung nhận dạng bảng điểm thể thao và learning-to-defer (mục 11) | 10 tài liệu |


# Tổng hợp số liệu bổ sung theo góp ý phản biện C (01/12/2026)

Số thô: `ket-qua-v2-adj.txt`. Script: `run-model.mts`, `sim-tier.mts`, `analyze-v2.py`.
Ground truth đã phân xử: `graded-59-adjudicated.txt` (xem `adjudication.md`). 59 ảnh thuộc 21 trận (`match-id.json`).
Mọi CI "cluster" = bootstrap 10 000 lần, lấy mẫu lại theo trận.

## 1. Người gán thứ hai và mức đồng thuận (góp ý: chỉ một người gán)

- Người gán 1: Tuấn Anh (cả 59 ảnh). Người gán 2 là người: Trần Chí Tiến, gán mù 39 ảnh (mỗi trận 1 ảnh: 21 ảnh tập 59 + 18 ảnh tập D),
  trên trang không hiện nhãn cũ hay kết quả AI (`gan-mu-39.html`, kết quả `gan-mu-39-ket-qua.txt`).
  - Trùng nguyên văn 34/39 ảnh. 3 ảnh lệch do ghi cả cột số ván thắng (trái quy ước; người gán 1 cũng từng mắc ở real02);
    sau khi áp quy ước trùng 37/39 (94,9%), ván 63/65, ô 128/130. 2 ảnh còn lệch (real12, real19) là lá số bị che, người gán tự đánh dấu "không chắc".
  - Cohen κ nhãn đúng/sai của lần đọc 01/12 trên 39 ảnh: nguyên văn 0,805 (Gemini), 0,948 (Llama); sau quy ước 1,000 cả hai.
- Trần Chí Tiến gán mù thêm toàn bộ 53 khung tập giữ riêng (`gan-mu-53-ket-qua.txt`): khớp nhãn hiện có 52/53, ảnh lệch duy nhất
  (frame1_103) cũng do ghi cột số ván thắng; sau quy ước 53/53, không nhãn nào đổi.
- Lần đọc độc lập thứ ba bằng VLM (Claude, cả 59 ảnh) dùng để rà soát:
- Trùng tỉ số cả ảnh 55/59 (93,2%), trùng ván 94/99 (94,9%), trùng ô điểm 190/198 (96,0%).
- Cohen κ cho nhãn đúng/sai của lần đọc: 0,963 (chuỗi 09/11), 0,856 (Gemini 01/12), 0,966 (Llama 01/12).
- 4 ảnh lệch được phân xử khi xem lại ảnh gốc; sửa 2 nhãn (real02: cột 0/1 là số ván thắng; frame2_42: ván 1 là 21-16).
  Hệ quả: lần đọc 09/11 của real02 chuyển từ đúng sang sai (đọc thừa ván) → độ chính xác bản nộp là 37/59 (62,7%), không phải 38/59.

## 2. Hai model đọc CÙNG 59 ảnh (góp ý: phân bổ model theo quota)

Chạy 01/12/2026, temperature 0, mỗi model riêng, không fallback.

| | Gemini 3.5 Flash-Lite | Llama 4 Scout 17B |
|---|---|---|
| Đúng cả ảnh | 46/59 = 78,0% (cluster 66,1–88,0) | 27/59 = 45,8% (cluster 32,4–61,1) |
| Đúng ván | 82/99 = 82,8% | 54/99 = 54,5% |
| Đúng ô điểm | 173/198 = 87,4% | 126/198 = 63,6% |
| AUROC của confidence | 0,54 (cluster 0,34–0,71) | 0,54 (cluster 0,49–0,61) |

- So khớp theo cặp (McNemar): Gemini đúng/Llama sai 22, ngược lại 3, cả hai đúng 24, cả hai sai 10; p = 0,0002.
- Chênh lệch 32,2 điểm % (cluster 11,7–50,6).
- Llama báo confidence ≥ 0,99 cho cả 52 ảnh nó trả lời → ngưỡng confidence không lọc được gì.
- Chuỗi production (Gemini, rơi xuống Llama khi Gemini không trả lời): Gemini trả lời đủ 59 ảnh nên trùng kết quả Gemini.

## 3. Tier so với ngưỡng confidence, cùng tập ảnh

| Model | Chính sách | Tự xác nhận | Sai lọt | Precision (cluster CI) |
|---|---|---|---|---|
| Gemini | conf ≥ 0,95 | 53 | 11 | 79,2% (68,9–87,8) |
| Gemini | conf ≥ 0,99 | 24 | 5 | 79,2% (63,2–92,9) |
| Gemini | **tier (green)** | 40 | **6** | **85,0% (75,8–93,3)** |
| Llama | conf ≥ 0,95 | 52 | 27 | 48,1% (34,2–64,6) |
| Llama | **tier (green)** | 32 | **13** | **59,4% (40,7–80,0)** |

Lý do hạ mức (Gemini): không tự ghép cột theo tên 14, AI không đọc được 2, ô dưới 0,9: 2, gần trùng 1, nhiều bảng 1.

## 4. Ngưỡng trên dữ liệu giữ riêng (góp ý: kiểm tra ngưỡng trên tập giữ riêng)

- Chính sách tier và ngưỡng ô 0,9 nằm trong code production từ commit 73c74ab / e58727e (21/10/2026), trước lần chạy thí nghiệm đầu (09/11). Không tham số nào được chỉnh theo dữ liệu.
- Baseline được cho lợi thế: chọn ngưỡng tốt nhất trên 20 trận còn lại, áp lên trận bị giữ ra (leave-one-match-out):
  - Gemini: baseline 48 tự xác nhận, 11 sai (77,1%) — tier 40, 6 sai (85,0%).
  - Llama: baseline 52, 27 sai (48,1%) — tier 32, 13 sai (59,4%).

## 5. Tương quan ảnh cùng trận (góp ý: ảnh không độc lập)

- Bản nộp 09/11 tính lại với ground truth đã phân xử: tier 7 sai lọt, conf ≥ 0,95: 20 sai lọt;
  hiệu số 13 (cluster CI 5–24, không chứa 0). Precision tier 80,6% (cluster 67,6–91,1) so với 63,6% (48,9–78,0).
  AUROC 0,45 (cluster 0,33–0,61).
- Chỉ giữ 1 ảnh mỗi trận (21 ảnh, rút 10 000 lần):
  - bản nộp: precision tier 80,7% vs conf ≥ 0,95: 65,1%; sai lọt trung bình 2,01 vs 7,15.
  - Gemini 01/12: 85,3% vs 75,9%; sai lọt 1,81 vs 4,79.
  - Llama 01/12: 65,6% vs 54,1%; sai lọt 3,40 vs 8,38.

## 6. Bật tín hiệu ảnh trùng thật (góp ý: tín hiệu production bị tắt)

- SHA-256 trên byte gốc và dHash 64-bit (Hamming ≤ 6) bằng hàm production, so với ảnh của trận khác.
- Phép thử dùng lại ảnh (59 ảnh gửi lại như hồ sơ mới):

| Biến đổi | Bị bắt |
|---|---|
| Gửi lại nguyên file | 59/59 (trùng chính xác → red) |
| Thu nhỏ 75% | 59/59 (gần trùng) |
| Nén JPEG chất lượng 80 | 55/59 |
| Cắt mép 3% | 32/59 (dHash yếu với cắt xén) |

## 7. Lỗi lọt green và cửa sổ phản đối (góp ý: đánh giá luồng phản đối)

Lỗi lọt green có làm đổi bên đang dẫn không (đội bị thiệt có động cơ phản đối):

- Gemini 01/12: 6 lỗi green, 3 đổi bên dẫn (real06, real08, frame_67), 3 không đổi (thiếu ván đang đánh).
- Llama 01/12: 13 lỗi green, 4 đổi bên dẫn.
- Bản nộp 09/11: 7 lỗi green, 2 đổi bên dẫn.

Kiểu lỗi green của Gemini: thiếu ván 4 (real04, real08, frame2_105, Aadya_100), đọc cột thành hàng 1 (real06), sai chữ số 1 (frame_67).
## 8. Tổng hợp bốn tập dữ liệu (kết luận chính)

Mọi tập dùng cùng chính sách tier (cố định trong code từ 21/10/2026) và cùng ngưỡng so sánh conf ≥ 0,95.
"Lọt" = ảnh đọc sai nhưng vẫn được tự xác nhận. Số của chuỗi production (Gemini; Llama chỉ dùng khi Gemini không trả lời).

| Tập | Ảnh / trận | Conf ≥ 0,95: lọt / tự xác nhận | Tier: lọt / tự xác nhận |
|---|---|---|---|
| A. Bản nộp 09/11 (GT đã phân xử) | 59 / 21 | 20 / 55 (precision 63,6%) | 7 / 36 (80,6%) |
| B. Chạy lại 01/12, cùng 59 ảnh | 59 / 21 | 11 / 53 (79,2%) | 6 / 40 (85,0%) |
| C. Tập giữ riêng Roboflow | 53 / 4 | 3 / 50 (94,0%) | 1 / 39 (97,4%) |
| D. Nhiều trận độc lập (BWF TV, phong trào VN, chuyên nghiệp VN) | 18 / 18 | 4 / 18 (77,8%) | 2 / 9 (77,8%) |

Llama 4 Scout (chạy riêng): B 27 → 13, C 12 → 6, D 5 → 2 lỗi lọt (conf ≥ 0,95 → tier).

Kết luận đúng trên cả bốn tập: tier luôn để lọt ít lỗi hơn ngưỡng confidence (Gemini 01/12 cộng các tập B, C, D — 130 ảnh: 18 → 9; tập A là cùng 59 ảnh với B nên không cộng dồn).
Precision của tier cao hơn hoặc bằng ngưỡng confidence (bằng nhau ở tập D). Nên trình bày đóng góp là
"giảm số kết quả sai được tự xác nhận", không khẳng định tier luôn có precision cao hơn.

Chi tiết tập C và D:
- C (`holdout-53.txt`, `ket-qua-v2-h53.txt`): 53 khung Roboflow chưa dùng, nhãn đọc mù lần 2 khớp 53/53 nhãn lần 1.
  Gemini đúng 50/53 (94,3%), Llama 38/53 (71,7%); McNemar p = 0,0018. LOMO: baseline 3 lỗi lọt, tier 1.
- D (`multi-truth.txt`, `samples-internet/multi/index.csv` ghi nguồn từng ảnh, `ket-qua-v2-mm.txt`): mỗi trận 1 ảnh;
  10 trận quốc tế, 4 trận phong trào VN, 4 trận chuyên nghiệp VN. Gemini đúng 14/18 (77,8%), Llama 12/18 (66,7%).
  Hai lỗi lọt green của Gemini đều là thiếu ván đang đánh (v03, p04) — cùng kiểu lỗi đã thấy ở tập B và C.

## 9. Tín hiệu giờ chụp (EXIF) — kiểm chức năng (góp ý: tín hiệu thời gian bị tắt)

Script `exif-test.mts`, kết quả `exif-test.json`. Chèn `DateTimeOriginal` (+07:00) vào bản sao JPEG của toàn bộ 130 ảnh,
đọc lại bằng hàm production `readCapturedAt`, xếp mức bằng `classifyImage`. Khung trận giả định 19:00–20:30.

| Kịch bản | Mã lý do mong đợi | Đúng | Mức |
|---|---|---|---|
| Chụp 20:35 (ngay sau trận) | không | 130/130 | green |
| Chụp 18:35 (sớm 25 phút, trong dung sai 30 phút) | không | 130/130 | green |
| Chụp trước giờ bắt đầu 2 giờ | CAPTURED_BEFORE_START | 130/130 | red |
| Chụp sau khi kết thúc 3 giờ | CAPTURED_LATE | 130/130 | yellow |
| Không có EXIF (ảnh tải lại, ảnh chụp màn hình) | NO_CAPTURE_TIME | 130/130 | yellow |

Phạm vi: số liệu mục 2–8 tương ứng kịch bản ảnh chụp bằng điện thoại trong khung trận (EXIF hợp lệ), là điều kiện sử dụng
thực tế của luồng khai kết quả. Ảnh không có EXIF luôn được đưa về yellow (người kiểm), nên không thể tự xác nhận.

## 10. Cửa sổ phản đối của đội còn lại (góp ý: đánh giá luồng phản đối)

Script `appeal-sim.py`. Giả định: đội bị thiệt (bản nháp làm đổi bên thắng/bên dẫn so với thực tế) sẽ phản đối trong cửa sổ;
bản nháp đúng không bị phản đối. Chuỗi production (Gemini):

| Tập | Green | Lỗi lọt green | Bị chặn bởi phản đối | Còn lại sau phản đối |
|---|---|---|---|---|
| B (59 ảnh) | 40 | 6 | 3 | 3 |
| C (53 khung) | 39 | 1 | 1 | 0 |
| D (18 trận) | 9 | 2 | 1 | 1 |
| Tổng | 88 | 9 | 5 | **4 (4,5%)** |

Cả 4 lỗi còn lại đều là thiếu ván đang đánh (real04, frame2_105, Aadya_100, p04) và không làm đổi bên thắng/dẫn,
tức không làm đổi kết quả trận dùng để xếp hạng và phân bổ tiền.

Độ nhạy theo xác suất p mà đội bị thiệt thật sự phản đối, và so với baseline conf ≥ 0,95 cũng có cửa sổ phản đối
(script `appeal-sim.mjs`, bản Node của `appeal-sim.py`; cộng ba tập B, C, D; lỗi còn lại = lỗi lọt − p × lỗi đổi bên):

| Model | Chính sách | Tự xác nhận | p = 1 | p = 0,8 | p = 0,5 | p = 0 |
|---|---|---|---|---|---|---|
| Gemini | tier | 88 | 4 (4,5%) | 5 (5,7%) | 6,5 (7,4%) | 9 (10,2%) |
| Gemini | conf ≥ 0,95 | 121 | 8 (6,6%) | 10 (8,3%) | 13 (10,7%) | 18 (14,9%) |
| Llama | tier | 71 | 16 (22,5%) | 17 (23,9%) | 18,5 (26,1%) | 21 (29,6%) |
| Llama | conf ≥ 0,95 | 118 | 21 (17,8%) | 25,6 (21,7%) | 32,5 (27,5%) | 44 (37,3%) |

- Với mọi p, tier để lại ít lỗi hơn về số lượng ở cả hai model.
- Lưu ý trung thực: với Llama khi p ≥ 0,8, tỉ lệ lỗi trên số tự xác nhận của tier cao hơn baseline. Lý do: phần lớn lỗi
  baseline mà tier loại bỏ là lỗi đổi bên thắng, vốn cửa sổ phản đối cũng bắt được; phần còn lại của cả hai là lỗi thiếu ván
  không đổi bên. Tier và cửa sổ phản đối chồng lấn một phần; tier có giá trị nhất khi đội bị thiệt không phản đối.

## 11. Tài liệu tham khảo bổ sung (góp ý: tài liệu còn thiếu)

Nhận dạng bảng điểm thể thao:
- A. Ghosh, C. V. Jawahar. SmartTennisTV: Automatic indexing of tennis videos. NCVPRIPG 2017. arXiv:1801.01430 (định vị và đọc scorecard, dùng luật thi đấu để sửa kết quả OCR — gần ý tưởng "hợp lệ theo luật điểm" của tier).
- Hsieh et al. Baseball scoreboard caption recognition (template matching + bộ phân loại chữ số), Springer LNCS 2008, doi:10.1007/978-3-540-87442-3_43.
- MediaEval 2023 SportsVideo task, score recognition từ bảng điểm bằng OCR + CNN. CEUR-WS Vol-3658, paper 33.

Dự đoán có lựa chọn / chuyển cho người (selective prediction, learning to defer):
- C. K. Chow. On optimum recognition error and reject tradeoff. IEEE Trans. Information Theory 16(1), 1970.
- Y. Geifman, R. El-Yaniv. Selective classification for deep neural networks. NeurIPS 2017.
- D. Madras, T. Pitassi, R. Zemel. Predict responsibly: Improving fairness and accuracy by learning to defer. NeurIPS 2018.
- H. Mozannar, D. Sontag. Consistent estimators for learning to defer to an expert. ICML 2020.
- J. V. Alves et al. Cost-sensitive learning to defer to multiple experts with workload constraints. TMLR 2024, arXiv:2403.06906 (bài toán chuyển cho người trong duyệt gian lận tài chính).

Độ tin cậy của điểm confidence:
- C. Guo, G. Pleiss, Y. Sun, K. Q. Weinberger. On calibration of modern neural networks. ICML 2017.
- S. Amershi et al. Guidelines for human-AI interaction. CHI 2019.

Ghi chú cho người viết: kiểm lại số trang/DOI chính thức trước khi đưa vào danh mục (các bài Chow, Geifman, Madras, Mozannar, Guo, Amershi là bài kinh điển; ba bài scoreboard và Alves đã đối chiếu qua tìm kiếm ngày 01/12/2026).
