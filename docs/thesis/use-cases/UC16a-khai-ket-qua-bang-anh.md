---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - docs/product/use-cases/UC-RA-01-khai-ket-qua-bang-anh.md (approved — basic flow, AF1–AF8, EX1–EX3, EX8)
  - docs/product/specs/result-ocr-autoconfirm.md (BR-RA-*), docs/architecture/result-ocr-tech-design.md
  - services/matchmaking-service/src/routes/matchResults.ts (result-evidence/uploads, result-uploads, result-claims, result-responses/confirm|object)
  - services/matchmaking-service/src/domain/resultOcr.ts (readUploads, READ_CONCURRENCY = 3)
  - services/matchmaking-service/src/domain/deadlines.ts (cửa sổ Xanh 2h / Vàng 6h / Đỏ 12h)
  - services/matchmaking-service/src/domain/resultClaimsV2.ts (acceptByLosingTeam, confirmV2; D63)
  - services/matchmaking-service/src/domain/ratedResults.ts (rating kèo giao lưu; D59)
  - apps/web/src/components/result/reporter/DraftEditor.tsx (so sánh điểm set; BR-RA-25)
  - services/matchmaking-service/src/domain/matchResults.ts (DECLARATION_WINDOW_MS = 12h)
---

# UC16a — Khai kết quả trận bằng ảnh và tự chốt

Rút gọn từ UC-RA-01 (đã duyệt), cập nhật theo D63. Phần tranh chấp tầng 1, tầng 2, kháng nghị, báo sự cố tách
sang UC16b.

## 1. Use case ID

UC16a

## 2. Use case name

Khai kết quả trận bằng ảnh (AI đọc ảnh) và tự chốt

## 3. Mô tả

Sau giờ chơi, một thành viên của kèo chụp ảnh bảng tỉ số và gửi lên. AI đọc ảnh thành tỉ số
từng set; hệ thống kiểm luật, xếp **mức tin cậy Xanh / Vàng / Đỏ**, suy ra bên thắng bằng code
và mở cửa sổ phản hồi cho đội kia. Đội kia đồng ý hoặc hết hạn mà không ai phản đối thì hệ thống
**tự chốt**: chia tiền tạm giữ, cập nhật rating và điểm bảng xếp hạng.

## 4. Tiền điều kiện

- Người chơi đã đăng nhập và thuộc danh sách người chơi (roster) của kèo đơn (2 người) hoặc đôi (4 người).
- Kèo đã qua giờ kết thúc; hồ sơ kết quả đang mở khai, áp luật mới `ra_v1`.
- Còn trong cửa sổ khai **12 giờ** (giãn qua đêm nếu hạn rơi vào 23:00–07:00).
- Người khai chưa dùng hết hạn mức **7 ảnh của mình** trong hồ sơ (ảnh kháng nghị tính riêng).

## 5. Hậu điều kiện

- **Thành công:** hồ sơ ở kết quả cuối (một đội thắng hoặc không có kết quả); tiền tạm giữ chia
  bằng code; rating và điểm bảng xếp hạng cập nhật đúng một lần; mọi lần AI đọc ảnh được lưu
  cùng đầu vào để đo đạc.
- **Có bất đồng:** chuyển sang UC16b, tiền và điểm vẫn khóa.
- **Luôn đúng:** bản khai đã gửi không sửa được; **AI không quyết định bên thắng hay số tiền**.

## 6. Actor chính

Người chơi khai kết quả (bất kỳ thành viên nào trong roster).

## 7. Actor phụ

- **Thành viên đội kia:** đồng ý hoặc phản đối kết quả đề xuất.
- **Đồng đội của người khai:** gửi thêm ảnh hoặc bản khai.
- **AI (Gemini) – đọc ảnh:** chuyển ảnh bảng tỉ số thành tỉ số từng set, nhãn cột, độ chắc từng ô (chuỗi model miễn phí có dự phòng).
- **Bộ hẹn giờ hệ thống:** chốt khi hết hạn (quét định kỳ và khi có người mở hồ sơ).

## 8. Quan hệ

- `<<include>>` Đọc ảnh tỉ số bằng AI.
- `<<extend>>` bởi UC16b Giải quyết tranh chấp kết quả trận (khi có phản đối, mức Đỏ hoặc báo sự cố).

## 9. Basic flow — kèo đơn, ảnh rõ, AI đọc được, đội kia đồng ý

| Người khai / Đội kia | Hệ thống |
|---|---|
| 1. **Người khai** mở chi tiết kèo, khối "Kết quả trận". | 2. Hiện hạn khai, nút "Chọn ảnh", số ảnh còn được nộp. |
| 3. Chọn 1–5 ảnh bảng tỉ số (thư viện hoặc camera). | 4. Kiểm định dạng (JPG / PNG / WebP), tối đa 15 MB / ảnh và hạn mức ảnh. Lưu ảnh gốc ở kho riêng tư, trích giờ chụp, checksum, vân tay ảnh. |
| | 5. Gửi từng ảnh cho AI đọc (tối đa **3 ảnh song song**, tổng tối đa **30 giây**, tự chuyển model dự phòng khi lỗi). Nhận tỉ số từng set, nhãn cột, độ chắc từng ô. |
| | 6. Gộp set theo thứ tự, khớp cột với đội theo tên thành viên, kiểm luật tỉ số và thể thức (BO3 / BO5), giờ chụp, trùng ảnh. Hiện **bản nháp** tỉ số kèm ảnh nguồn từng set và mức dự kiến **Xanh**. |
| 7. Kiểm bản nháp, không sửa ô nào, bấm **Gửi**. | 8. Tính lại mức ở server, ghi bản khai (không sửa được), **suy ra bên thắng bằng code**. Mở cửa sổ phản hồi **2 giờ** (giãn qua đêm), báo cả roster. |
| 9. **Thành viên đội kia** xem kết quả đề xuất, ảnh, số AI đọc, bấm **Đồng ý**. | 10. Kiểm đồng ý đúng phiên bản bản khai đang xem. **Chốt** kết quả cuối, chia tiền tạm giữ cho đội thắng, cập nhật rating và điểm bảng xếp hạng một lần, báo roster. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | **Mức Vàng**: có ô AI đọc chưa chắc (< 0,9), người khai sửa ô hoặc tự chọn cột, set không có ảnh, ảnh thiếu giờ chụp hoặc chụp sau giờ kết thúc quá 2 giờ, ảnh gần trùng hồ sơ khác, nhiều bảng điểm, các ảnh cùng set lệch nhau, hoặc người khai uy tín Thấp | Xếp **Vàng**, mở cửa sổ phản hồi **6 giờ**. Hiện lý do cho roster nhưng không bao giờ nêu uy tín. Số AI đọc ban đầu vẫn hiện cạnh số đã sửa. → bước 9. |
| A2 | **AI không đọc được** (mọi model lỗi, hết hạn mức, quá 30 giây, hoặc đang tắt) | Báo đọc ảnh không thành công, mở bảng gõ tay theo số set của thể thức; ảnh vẫn kèm bản khai. Người khai gõ tỉ số, gửi → tối đa mức **Vàng** (A1). Khi AI hoạt động lại, đọc bù để bổ sung thông tin, không đổi bản khai. |
| A3 | **Hết hạn phản hồi**, không ai phản đối, bản khai không ở mức Đỏ | Bộ hẹn giờ chốt theo kết quả đề xuất; chạy lại nhiều lần vẫn chỉ chốt một lần. |
| A4 | **Kèo đôi** | **Một** người của đội bị xử thua đồng ý hoặc gửi bản cùng bên thắng → **chốt ngay**, không chờ người còn lại (D63). Ngoại lệ: người chấp nhận là người được chủ kèo trả tiền thay thì chỉ chốt sớm khi chủ kèo cũng chấp nhận; hệ thống báo cho chủ kèo, nếu không thì chờ hết cửa sổ phản hồi. |
| A5 | Người khai tự khai **đội mình thua** | Xử như đội thua chấp nhận: chốt ngay cho cả kèo đơn và kèo đôi; ngoại lệ trả thay như A4. |
| A6 | Đồng đội gửi thêm bản **cùng bên thắng**, mức cao hơn | Thêm vào bằng chứng; rút ngắn cửa sổ phản hồi theo mức mới (tính từ lúc mở ban đầu), không bao giờ kéo dài. |
| A7 | Tỉ số hòa hợp luật (hết giờ sân, hòa số set, set dở hòa) | Suy ra **không có kết quả**; khi chốt chia chi phí 50:50, không tính rating. |
| A8 | **Thay bản khai** khi còn cửa sổ khai, đội kia chưa phản hồi, đồng đội chưa có bản khác | Ghi bản mới, tính lại cửa sổ phản hồi theo mức mới; ảnh của bản cũ vẫn tính vào hạn mức. |
| A9 | Đội bị xử thua gửi bản **cùng bên thắng nhưng lệch điểm set** | Trước khi gửi, người khai thấy so sánh từng set và chọn dùng tỉ số đề xuất hoặc giữ tỉ số của mình. Giữ thì vẫn tính là đội thua chấp nhận; điểm set chính thức theo kết quả đề xuất, roster thấy nhãn "tỉ số set chưa thống nhất" (D63, BR-RA-25). |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 7 | `RESULT_SCORE_INVALID` | Tỉ số sai luật cầu lông hoặc sai thể thức: đánh dấu set sai, không ghi bản khai. |
| E2 | 6–8 | — | **Mức Đỏ** (ảnh trùng chính xác ảnh của hồ sơ khác, hoặc chụp trước giờ bắt đầu quá 30 phút): mở cửa sổ 12 giờ, hiện lý do; **không bao giờ tự chốt** — hết 12 giờ hoặc có người chấp nhận thì chuyển Admin (UC16b). Ảnh trùng chính xác ghi vi phạm uy tín tự động. |
| E3 | 9 | `RESULT_VERSION_STALE` | Đội kia đồng ý trên bản khai đã bị thay: từ chối, tải lại hồ sơ, báo "bản khai vừa được thay". |
| E4 | 9 | — | Đội kia **phản đối** hoặc **báo sự cố** → UC16b. |
| E5 | 2 | — | Hết cửa sổ khai 12 giờ mà không ai khai: ghi "không có kết quả" tạm, tiền vẫn khóa, mở thêm **12 giờ** (giãn qua đêm) để roster báo sự cố. Hết 12 giờ không ai báo thì chốt "không có kết quả"; có người báo thì chuyển Admin (UC16b A5). |
| E6 | 3–4 | `RESULT_EVIDENCE_LIMIT` | Sai định dạng hoặc quá 15 MB: từ chối ảnh đó. Tổng ảnh của người khai trong hồ sơ vượt 7: từ chối cả lượt gửi. |
| E7 | 9 | `RESULT_CONFIRM_LOSER_ONLY` | Chỉ thành viên đội bị xử thua được đồng ý kết quả. |
| E8 | 9 | `RESULT_ALREADY_CONFIRMED` | Người này đã đồng ý kết quả rồi. |

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-RA-* | Bất kỳ thành viên roster nào cũng được khai; cửa sổ khai 12 giờ, giãn qua đêm (23:00–07:00). |
| — | Cửa sổ phản hồi theo mức: **Xanh 2 giờ · Vàng 6 giờ · Đỏ 12 giờ (không tự chốt)**. |
| BR-RA-22, D63 | Một thành viên đội bị xử thua chấp nhận là chốt ngay, cả kèo đơn và kèo đôi. |
| BR-RA-23 | Người được trả thay chấp nhận thì chỉ chốt sớm khi người trả cũng chấp nhận. |
| D59 | Kèo giao lưu vẫn cập nhật rating; chỉ kèo xếp hạng mới vào số liệu và bảng xếp hạng mùa. |
| — | AI chỉ đọc ảnh thành số; bên thắng và số tiền do code quyết định. |
| BR-RA-02 | Mỗi lần gửi 1–5 ảnh; tối đa 7 ảnh / người / hồ sơ (ảnh kháng nghị tính riêng, tối đa 2), 15 MB / ảnh; đọc song song tối đa 3 ảnh, tổng 30 giây; chuỗi model có dự phòng. |
| — | Bản khai không sửa được; chỉ được thay khi còn cửa sổ khai và chưa có phản hồi. |
| — | Chốt kết quả là idempotent: rating, điểm, tiền chỉ cập nhật một lần. |
| — | Uy tín người khai ảnh hưởng mức nhưng không bao giờ hiển thị cho roster. |
