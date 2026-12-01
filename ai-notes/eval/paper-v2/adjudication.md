# Phân xử bất đồng nhãn (01/12/2026)

Người gán 1: Tuấn Anh (graded-59.txt). Người gán 2: Claude đọc bằng mắt (likert-truth-claude.json, độc lập, không hiện trên trang chấm).
Lệch 4/59 ảnh; xem lại ảnh gốc:

| Ảnh | Gán 1 | Gán 2 | Chốt | Lý do |
|---|---|---|---|---|
| real02.png | 0-1; 17-11 | 17-11 | **17-11** | Cột 0/1 trên overlay là số ván thắng, không phải một ván |
| frame2_42.jpg | 21-15; 15-6 | 21-16; 15-6 | **21-16; 15-6** | Overlay ghi rõ CHAN 21·15, KUMAR 16·6 → ván 1 21-16 |
| real28.png | 22-20; 0-0 | 22-20 | 22-20; 0-0 | Cột ván 2 hiện 0-0 (ván đang bắt đầu); giữ theo quy ước tính ván đang diễn ra |
| real19.jpg | 10-19 | 10-? | 10-19 | Lá phải bị che một phần, nét nhìn thấy khớp 19 |

# Tập giữ riêng 53 khung hình Roboflow (01/12/2026)

- `holdout-53.txt`: nhãn đọc mù lần 2 (Claude, không xem nhãn cũ hay kết quả AI), định dạng `file|tỉ số`.
- So với nhãn đọc lần 1 trong `roboflow80_index.csv` (cột `ti_so_mat_doc`): khớp 53/53, không cần phân xử.
- Quy ước: cột nhỏ trước điểm ở video frame1 là số ván thắng, không tính là ván; chỉ ghi các ván có điểm hiện trên overlay.
- Phân bố: Aadya 6, frame 18, frame1 14, frame2 15 (cùng 4 trận với 27 khung trong tập 59).
