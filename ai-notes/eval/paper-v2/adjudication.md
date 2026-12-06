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

# Người gán thứ hai là người (gán mù 39 ảnh, mỗi trận 1 ảnh, 03/12/2026)

- Trang gán: `gan-mu-39.html` (dựng bằng `make-blind-form.mjs`, danh sách `selection-39.txt`); không hiện nhãn cũ hay kết quả AI.
- Kết quả thô: `gan-mu-39-ket-qua.txt`. Người gán: Trần Chí Tiến (người gán 1 của tập 59 là Tuấn Anh, nên hai lần gán độc lập).
- So với ground truth đã phân xử (21 ảnh tập 59 + 18 ảnh tập D): trùng nguyên văn 34/39 ảnh, 60/68 ván, 122/136 ô.
- 5 ảnh lệch:

| Ảnh | Gán mù | GT đã phân xử | Loại | Chốt |
|---|---|---|---|---|
| real02.png | 0-1; 17-11 | 17-11 | Ghi cột số ván thắng (trái quy ước) | giữ GT |
| real32.png | 0-0; 7-10 | 7-10 | Ghi cột số ván thắng (trái quy ước) | giữ GT |
| frame1_1.jpg | 0-0; 6-16 | 6-16 | Ghi cột số ván thắng (trái quy ước; bảng sân ghi 6-16) | giữ GT |
| real12.jpg | 10-17 (không chắc) | 19-17 | Lá trái bị tay che chữ số đầu | giữ GT, ghi là ảnh mơ hồ |
| real19.jpg | 10-15 (không chắc) | 10-19 | Lá phải bị che một phần | giữ GT, ghi là ảnh mơ hồ |

- Sau khi áp quy ước bỏ cột số ván thắng: trùng 37/39 ảnh (94,9%); 2 ảnh lệch còn lại đều là lá số bị che và người gán đã tự đánh dấu "không chắc".
- Cohen κ cho nhãn đúng/sai của lần đọc 01/12 (39 ảnh): nguyên văn Gemini 0,805, Llama 0,948; sau áp quy ước cả hai 1,000
  (2 ảnh mơ hồ bị cả hai model đọc sai theo cả hai bộ nhãn, nên không đổi nhãn đúng/sai).

# Người gán là người cho 53 khung giữ riêng (gán mù, 03/12/2026)

- Trang gán: `gan-mu-53.html` (`make-blind-form.mjs h53`). Kết quả: `gan-mu-53-ket-qua.txt`. Người gán: Trần Chí Tiến.
- So với nhãn `holdout-53.txt`: khớp nguyên văn 52/53. Ảnh lệch duy nhất frame1_103.jpg: gán mù `0-1; 0-2`, nhãn cũ `0-2`.
  Overlay ghi CHN "< 1 2": số 1 là số ván đã thắng; bảng điểm cạnh sân ghi 0-2 → giữ `0-2` (lỗi quy ước cột số ván thắng, giống 3 ảnh ở lần gán 39).
- Sau khi áp quy ước: khớp 53/53. Không nhãn nào đổi, nên mọi số liệu tập giữ riêng giữ nguyên.
