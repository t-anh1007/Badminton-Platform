---
type: use-case-spec-thesis
uc: UC16b (gộp phần kết quả của UC31)
format: Template dacta.docx (PO, 17/11/2026)
source: docs/thesis/use-cases/UC16b-giai-quyet-tranh-chap-ket-qua.md
updated: 2026-11-17
---

# UC16b – Giải quyết tranh chấp kết quả trận

| Giải quyết tranh chấp kết quả trận | |
|---|---|
| Tiền điều kiện | Hồ sơ kết quả cần phân xử (từ UC16a): đội bị xử thua phản đối trong thời gian phản hồi, có người báo sự cố, hoặc bản khai mức Đỏ cần quản trị viên xem xét. |
| Hậu điều kiện | Hồ sơ có kết quả cuối; khoản giữ chờ kết quả và điểm được xử lý theo kết quả đó. Quyết định của quản trị viên là quyết định cuối. |
| Actor chính | Người chơi trong kèo |
| Actor phụ | AI (Gemini), Admin |

**Basic flow**

| Người chơi | Hệ thống |
|---|---|
| 1. Thành viên đội bị xử thua bấm "Phản đối", chọn "Tỉ số sai", bấm "Gửi phản đối". | |
| | 2. Mở 2 giờ nộp ảnh bằng chứng, tạm khóa tiền và điểm của kèo. |
| 3. Hai đội nộp ảnh bằng chứng, bấm "Đội tôi đã nộp đủ". | |
| | 4. Giữ kín ảnh của mỗi đội tới khi hết giờ hoặc cả hai đội đã nộp đủ. |
| | 5. Đọc và xếp mức từng ảnh; ảnh lạ chỉ bị loại riêng ảnh đó. |
| | 6. Xét theo luật bằng chứng: chỉ một đội có ảnh hợp lệ thì kết quả tạm theo đội đó. |
| | 7. Công bố kết quả tạm kèm lý do, mở 6 giờ kháng nghị. |
| 8. Một người của đội bị xử thua bấm "Chấp nhận kết quả". | |
| | 9. Chốt kết quả, chia khoản giữ chờ kết quả, cập nhật điểm. |
| | 10. Thông báo kết quả cuối cho cả kèo. |

**Alternative flow**

- **6. Cả hai đội đều có ảnh hợp lệ:**
  1. Hệ thống nhờ AI đối chiếu ảnh với luật thi đấu và các vụ đã xử trước đó.
  2. AI đủ chắc chắn thì hệ thống công bố "Phán quyết tạm", tiếp tục bước 7; chưa đủ chắc chắn thì chuyển quản trị viên xem xét (luồng "Admin phúc thẩm" bên dưới).
- **6. Không đội nào có ảnh hợp lệ:**
  1. Hệ thống ghi kết quả tạm "Không có kết quả", tiếp tục bước 7.
- **8. Hết 6 giờ mà không ai kháng nghị:**
  1. Hệ thống tự chốt, tiếp tục bước 9.
- **8. Đội bị xử thua kháng nghị:**
  1. Người chơi bấm "Kháng nghị", kèm tối đa 2 ảnh mới hoặc chọn điểm sai cụ thể.
  2. Hệ thống chuyển quản trị viên xem xét (luồng "Admin phúc thẩm").
- **1. Phản đối với lý do "Không có trận", bấm "Báo sự cố", hoặc bản khai mức Đỏ từ UC16a:**
  1. Hệ thống dừng mọi thời hạn, chuyển thẳng quản trị viên xem xét (luồng "Admin phúc thẩm").
- **Admin phúc thẩm:**
  1. Admin mở hồ sơ, xem bản khai, ảnh, tỉ số AI đọc và kết quả tạm.
  2. Admin chọn kết quả cuối, nhập lý do, xem trước ảnh hưởng tới tiền và điểm, xác nhận hai bước.
  3. Hệ thống chốt theo quyết định của quản trị viên, tiếp tục bước 9.

**Exception flow**

- **3. Hết 2 giờ nộp bằng chứng:**
  1. Hệ thống báo "Đã hết thời gian nộp bằng chứng." và xét với các ảnh đã nộp.
- **8. Kháng nghị không có căn cứ:**
  1. Hệ thống báo "Kháng nghị cần kèm ảnh mới hoặc chỉ ra điểm sai cụ thể trong lý do.", người chơi vẫn kháng nghị lại được trong thời hạn.
- **8. Quá 6 giờ:**
  1. Hệ thống báo "Đã hết thời gian kháng nghị."
- **Admin quá 48 giờ chưa quyết định:**
  1. Hệ thống nhắc Admin, không tự chia tiền.
