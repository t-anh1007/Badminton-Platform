---
type: use-case-spec-thesis
uc: UC16a
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC16a-khai-ket-qua-bang-anh.md
updated: 2026-11-17
---

# UC16a – Khai kết quả trận bằng ảnh và tự chốt

| Khai kết quả trận bằng ảnh và tự chốt | |
|---|---|
| Tiền điều kiện | Người chơi thuộc kèo đơn hoặc kèo đôi đã qua giờ kết thúc; còn trong thời hạn khai kết quả 12 giờ. |
| Hậu điều kiện | Kết quả được chốt: khoản giữ chờ kết quả được chia cho đội thắng (hòa thì chia đều), rating và điểm xếp hạng được cập nhật đúng một lần. AI chỉ đọc ảnh, không quyết định đội thắng hay số tiền. |
| Actor chính | Người chơi khai kết quả |
| Actor phụ | Thành viên đội kia, AI (Gemini) |

**Basic flow**

| Người khai kết quả | Thành viên đội kia | Hệ thống |
|---|---|---|
| 1. Mở kèo, vào phần "Kết quả trận". | | |
| 2. Chọn 1–5 ảnh bảng tỉ số. | | |
| | | 3. Lưu ảnh gốc, ghi lại giờ chụp. |
| | | 4. Nhờ AI đọc tỉ số từng set trên ảnh. |
| | | 5. Kiểm tra tỉ số theo luật cầu lông và thể thức của kèo. |
| | | 6. Xếp mức tin cậy Xanh, Vàng hoặc Đỏ. |
| | | 7. Hiển thị bản nháp tỉ số kèm ảnh và mức dự kiến. |
| 8. Kiểm tra bản nháp, bấm "Gửi kết quả". | | |
| | | 9. Ghi bản khai, xác định đội thắng. |
| | | 10. Mở thời gian phản hồi cho đội kia theo mức tin cậy: Xanh 2 giờ, Vàng 6 giờ. |
| | | 11. Thông báo cho cả kèo. |
| | 12. Xem kết quả, ảnh và tỉ số AI đọc. | |
| | 13. Bấm "Đồng ý kết quả". | |
| | | 14. Chốt kết quả. |
| | | 15. Chia khoản giữ chờ kết quả cho đội thắng. |
| | | 16. Cập nhật rating và điểm xếp hạng. |
| | | 17. Thông báo kết quả cuối cho cả kèo. |

**Alternative flow**

- **4. AI không đọc được ảnh:**
  1. Hệ thống báo chưa đọc được ảnh, mở bảng nhập tay theo số set của thể thức.
  2. Người khai nhập tỉ số theo ảnh; bản khai tối đa ở mức Vàng; tiếp tục bước 8.
- **8. Người khai sửa số AI đọc:**
  1. Hệ thống xếp mức Vàng, vẫn hiển thị số AI đọc cạnh số đã sửa; tiếp tục bước 9.
- **9. Hai đội hòa hợp lệ** (hết giờ sân khi đang hòa):
  1. Hệ thống ghi "Không có kết quả"; khi chốt, chi phí chia đều hai đội và không tính điểm xếp hạng.
- **13. Hết thời gian phản hồi mà đội kia không phản đối:**
  1. Hệ thống tự chốt, tiếp tục bước 14.
- **13. Kèo đôi:**
  1. Chỉ cần một người của đội kia đồng ý là chốt. Riêng người được chủ kèo trả phí giúp thì cần chủ kèo cùng đồng ý.

**Exception flow**

- **1. Hết 12 giờ mà không ai khai kết quả:**
  1. Hệ thống ghi tạm "Không có kết quả", cho thêm 12 giờ để báo sự cố; không ai báo thì chốt "Không có kết quả".
- **5. Tỉ số sai luật:**
  1. Hệ thống báo "Tỉ số chưa hợp lệ theo luật: set thắng cần 21 điểm, từ 20–20 phải hơn 2 điểm (tối đa 30).", quay lại bước 7.
- **6. Mức Đỏ** (ảnh trùng với hồ sơ khác hoặc chụp trước giờ chơi quá 30 phút):
  1. Hệ thống báo kết quả có ảnh lạ không tự chốt, mở 12 giờ phản hồi.
  2. Hết 12 giờ hoặc khi đội kia đồng ý, hệ thống chuyển quản trị viên xem xét (UC16b).
- **13. Đội kia phản đối hoặc báo sự cố:**
  1. Thành viên đội kia bấm "Phản đối" hoặc "Báo sự cố".
  2. Hệ thống chuyển sang giải quyết tranh chấp kết quả (UC16b).
