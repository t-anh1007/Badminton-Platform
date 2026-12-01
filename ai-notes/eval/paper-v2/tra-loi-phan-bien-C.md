# Đối chiếu góp ý phản biện C → số liệu bổ sung

Số liệu chi tiết: `tong-hop.md` (mục ghi trong ngoặc).

| # | Góp ý của C | Đã làm | Kết quả chính |
|---|---|---|---|
| 1 | Ground truth chỉ một người gán | Người gán thứ hai độc lập, phân xử ảnh lệch (mục 1, `adjudication.md`) | Trùng 93,2% theo ảnh, 96,0% theo ô; κ 0,86–0,97; sửa 2 nhãn |
| 2 | 27 ảnh từ 4 trận, ảnh không độc lập | CI cluster bootstrap theo trận; kiểm 1 ảnh/trận; thêm tập 18 trận độc lập (mục 5, 8) | Hiệu số lỗi lọt 13 [5; 24] không chứa 0 |
| 3 | Hai model đọc khác tập ảnh | Chạy lại cả hai model trên cùng ảnh ở 3 tập (mục 2, 8) | McNemar p = 0,0002 (59 ảnh), p = 0,0018 (53 khung) |
| 4 | Tín hiệu thời gian/ảnh trùng bị tắt | Bật SHA-256 + dHash thật (mục 6); kiểm chức năng EXIF 5 kịch bản (mục 9) | Bắt 59/59 ảnh gửi lại, 59/59 thu nhỏ; EXIF đúng 130/130 mọi kịch bản |
| 5 | Lỗi thiếu ván lọt tier, cần đánh giá luồng phản đối | Mô phỏng cửa sổ phản đối (mục 7, 10) | Lỗi lọt sau phản đối 4/88 (4,5%), không lỗi nào đổi bên thắng |
| 6 | Ngưỡng chỉnh trên tập đánh giá | Tier cố định trong code từ 21/10 (commit 73c74ab/e58727e) trước thí nghiệm; tập giữ riêng 53 khung; LOMO cho baseline (mục 4, 8) | Tập giữ riêng: tier 1 lỗi lọt / 39 so với 3 / 50 |
| 7 | Tập mẫu nhỏ | 59 → 130 ảnh, khoảng 43 trận, thêm trận phong trào và chuyên nghiệp VN (mục 8) | Tier giảm lỗi lọt ở cả 4 tập; tổng 18 → 9 |
| 8 | Tài liệu tham khảo thiếu | Bổ sung nhận dạng bảng điểm thể thao và learning-to-defer (mục 11) | 10 tài liệu |
