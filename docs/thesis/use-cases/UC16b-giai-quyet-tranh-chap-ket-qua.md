---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-17
source:
  - docs/product/use-cases/UC-RA-01-khai-ket-qua-bang-anh.md (approved — EX4, EX5, EX6, EX7)
  - docs/product/specs/result-ocr-autoconfirm.md (BR-RA-30..42), docs/architecture/result-ocr-tech-design.md §4.3–4.5, §7
  - services/matchmaking-service/src/routes/matchResults.ts (result-responses/object, result-evidence, result-evidence/dispute, result-evidence/done, result-appeals, result-rulings/:id/accept, incidents, admin-decision/preview, admin-decision)
  - services/matchmaking-service/src/domain/resultDisputeV2.ts (UNREAD_RETRY_MS = 30 phút, APPEAL_MAX_PHOTOS = 2, submitAppeal, acceptRuling; D63)
  - services/matchmaking-service/src/domain/resultSweepV2.ts (hết hạn kháng nghị với "Không có kết quả")
  - apps/web/src/components/result/dispute/AppealDialog.tsx (5 căn cứ chọn sẵn)
  - services/matchmaking-service/src/domain/disputeRulingJob.ts (searchKnowledge, proposeRuling, rulingThreshold)
  - services/matchmaking-service/src/lib/aiClients.ts (RULING_CONFIDENCE_THRESHOLD mặc định 0,85)
  - services/matchmaking-service/src/domain/resultLifecycle.ts (ADMIN_SLA_MS = 48h, báo vắng sau 15 phút)
  - services/matchmaking-service/src/domain/deadlines.ts (nộp bằng chứng 2h, kháng nghị 6h)
---

# UC16b — Giải quyết tranh chấp kết quả trận

Gộp UC16b (người chơi) và phần phúc thẩm kết quả kèo của UC31 (Admin). Rút gọn từ UC-RA-01
EX4–EX7, cập nhật theo D63.

## 1. Use case ID

UC16b (kèm UC31b Phúc thẩm và ra kết quả cuối)

## 2. Use case name

Giải quyết tranh chấp kết quả trận

## 3. Mô tả

Khi đội kia phản đối kết quả đề xuất (UC16a), hệ thống mở **tranh chấp hai tầng**:
- **Tầng 1:** hai đội nộp ảnh bằng chứng trong 2 giờ, code xét theo luật bằng chứng.
- **Tầng 2:** khi cả hai bên đều có bằng chứng hợp lệ, **AI agent dùng RAG** (luật + án lệ)
  soạn phán quyết tạm.

Kết quả tạm được công bố kèm 6 giờ kháng nghị; kháng nghị có căn cứ, mức Đỏ, AI không chắc hoặc
báo sự cố thì chuyển **Admin phúc thẩm** (SLA 48 giờ). Quyết định của Admin là cuối cùng.

## 4. Tiền điều kiện

- Hồ sơ kết quả theo luật `ra_v1` đã có kết quả đề xuất (UC16a) và đang trong cửa sổ phản hồi;
  hoặc đang trong cửa sổ khai / phản hồi / nộp bằng chứng (với báo sự cố).
- Người thao tác thuộc roster của kèo (Admin với bước phúc thẩm).

## 5. Hậu điều kiện

- **Thành công:** hồ sơ có kết quả cuối (Đội A thắng / Đội B thắng / Không có kết quả); tiền
  tạm giữ và điểm được giải phóng theo kết quả; phán quyết lưu kèm lý do, trích dẫn, độ tin cậy;
  quyết định Admin lưu làm án lệ ẩn danh cho các lần truy hồi sau.
- **Trong khi tranh chấp:** tiền tạm giữ và điểm bị khóa; tiền sân của chủ sân không bị ảnh hưởng.

## 6. Actor chính

- Người chơi trong roster (phản đối, nộp bằng chứng, kháng nghị, chấp nhận, báo sự cố).
- Admin (phúc thẩm).

## 7. Actor phụ

- **AI (Gemini) – phán quyết tạm:** truy hồi luật, án lệ và soạn phán quyết từ **văn bản**
  bằng chứng (không nhận ảnh, không nhận uy tín).
- **AI (Gemini) – đọc ảnh:** đọc ảnh bằng chứng mới nộp.
- **Bộ hẹn giờ hệ thống:** đóng cửa sổ nộp bằng chứng, kháng nghị; nhắc SLA Admin.

## 8. Quan hệ

- `<<extend>>` UC16a (điểm mở rộng: đội kia phản đối, mức Đỏ, báo sự cố).
- `<<extend>>`: Nộp bằng chứng · Phán quyết tạm bằng AI · Kháng nghị phán quyết · Chấp nhận phán quyết · Báo sự cố.
- UC31b Phúc thẩm `<<include>>` Xem trước tác động quyết định.

## 9. Basic flow — tranh chấp tầng 1 có một bên đủ bằng chứng, không kháng nghị

| Người chơi (roster) | Hệ thống |
|---|---|
| 1. Thành viên đội kia bấm **Phản đối** với lý do "tỉ số sai" (hoặc gửi bản khai khác bên thắng). | 2. Kiểm người phản đối thuộc roster, cửa sổ còn mở; người uy tín Thấp phải kèm ảnh. Mở **cửa sổ nộp bằng chứng 2 giờ**, khóa tiền tạm giữ và điểm. |
| 3. Hai đội nộp ảnh bằng chứng, bấm **"Đội tôi đã nộp đủ"**. | 4. Giữ kín ảnh mới tới khi hết 2 giờ hoặc cả hai đội bấm nộp đủ. Đọc và xếp mức từng ảnh (AI đọc ảnh), gom theo bên thắng mà ảnh ủng hộ; ảnh lạ chỉ bị loại riêng ảnh đó. |
| | 5. **Tầng 1:** chỉ một bên có bằng chứng hợp lệ (Xanh / Vàng) → kết quả tạm theo bên đó; không bên nào có → "Không có kết quả" tạm. |
| | 6. Công bố kết quả tạm kèm lý do, trích luật; mở **6 giờ kháng nghị**; báo roster. |
| 7. **Một người** của bên bị xử thua bấm **Chấp nhận**, hoặc không ai làm gì. | 8. Có người chấp nhận hoặc hết 6 giờ → **chốt** theo kết quả tạm: chia tiền tạm giữ, cập nhật điểm một lần, báo roster. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | **Tầng 2 — AI phán quyết tạm** (bước 5: cả hai bên có bằng chứng hợp lệ) | Dựng đầu vào chỉ là văn bản (tỉ số AI đọc, kết quả kiểm giờ chụp / trùng ảnh, mức từng ảnh, thời điểm gửi). Truy hồi luật, án lệ, mẫu bằng tìm kiếm lai (vector + toàn văn). AI soạn một trong ba kết quả kèm lý do, trích dẫn, độ tin cậy. Hệ thống kiểm khuôn và kiểm mọi trích dẫn nằm trong tập đoạn đã truy hồi; sai thì thử model kế tiếp. Độ tin cậy **≥ 0,85** → công bố phán quyết tạm → bước 6. |
| A2 | Tầng 2: độ tin cậy thấp, AI lỗi, hết chuỗi model hoặc không truy hồi được đoạn nào | Chuyển Admin kèm bản phân tích (nếu có) → A4. |
| A3 | Bước 7: bên bị xử thua **kháng nghị** trong 6 giờ, kèm ảnh mới (tối đa 2) hoặc chọn căn cứ: ảnh của đội mình bị xếp mức sai · tỉ số đọc từ ảnh bị sai · ảnh của đội kia không hợp lệ · kết quả tạm không đúng với trận đã đánh · lý do khác (bắt buộc ghi chú) | Kháng nghị hợp lệ → đưa vào hàng chờ Admin lý do "Kháng nghị" → A4. |
| A3a | Kháng nghị với kết quả tạm **"Không có kết quả"** | Cả hai đội được kháng nghị trong một hồ sơ, nội dung giữ kín với đội kia. Chỉ chuyển Admin khi đội còn lại cũng đã kháng nghị hoặc chấp nhận, hoặc khi hết 6 giờ. |
| A8 | Ngoại lệ ở bước 7 | Kết quả tạm "Không có kết quả": cần **một người của mỗi đội** chấp nhận mới chốt sớm. Người được chủ kèo trả tiền thay chấp nhận: chỉ chốt sớm khi chủ kèo cũng chấp nhận (BR-RA-23). |
| A4 | **Admin phúc thẩm** (UC31b) | Admin xem bản khai, ảnh, số AI đọc, tín hiệu ảnh, phán quyết tạm, ghi chú AI; chọn một trong ba kết quả, viết lý do, đánh giá kháng nghị có căn cứ hay không, xác nhận vi phạm nếu có. Hệ thống **xem trước tác động** (tiền, điểm), Admin **xác nhận hai bước** → chốt kết quả cuối, hiện lý do của Admin cho roster, lưu làm án lệ ẩn danh. SLA 48 giờ; quá SLA hệ thống nhắc Admin, **không tự chia tiền**. |
| A5 | **Báo sự cố** (không có trận, vắng mặt, bỏ dở…) trong cửa sổ khai, phản hồi hoặc nộp bằng chứng; mỗi người một lần mỗi hồ sơ | Dừng mọi bộ đếm, chuyển thẳng Admin (A4), không qua tầng 1 / 2. Admin luôn ra kết quả cuối; hồ sơ không quay lại bước cũ. |
| A6 | Hồ sơ mức **Đỏ** từ UC16a | Hết 12 giờ hoặc có người chấp nhận → chuyển Admin (A4). |
| A7 | Ảnh bằng chứng mới chưa đọc được | Thử lại trong 30 phút; vẫn không được → chuyển Admin. |
| A9 | Bước 1: thành viên đội bị xử thua **Phản đối** với lý do **"Không có trận"** | Hệ thống xử như báo sự cố loại "không diễn ra" (tính vào lượt báo sự cố của người đó): không mở cửa sổ nộp bằng chứng, chuyển thẳng Admin (A4). |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 1 | `RESULT_RESPONSE_CLOSED` | Kết quả không còn nhận phản hồi. |
| E2 | 1 | `RESULT_OBJECTION_EVIDENCE_REQUIRED` | Người uy tín Thấp phản đối mà không kèm ảnh. |
| E3 | 1, 3 | `RESULT_ROSTER_ONLY` | Người thao tác không thuộc kèo. |
| E4 | 3 | `RESULT_EVIDENCE_WINDOW_CLOSED` | Hết 2 giờ nộp bằng chứng. |
| E5 | 7, A3 | `RESULT_VERSION_STALE` | Kết quả tạm vừa thay đổi; tải lại trước khi thao tác. |
| E6 | A3 | `RESULT_APPEAL_CLOSED` | Hết 6 giờ kháng nghị. |
| E7 | A3 | `RESULT_APPEAL_LOSER_ONLY` | Chỉ bên bị xử thua được kháng nghị / chấp nhận. |
| E8 | A3, A8 | `RESULT_APPEAL_ALREADY_SENT` | Đội đã gửi kháng nghị; với "Không có kết quả", đội đó cũng không chấp nhận được nữa. |
| E9 | A3 | `RESULT_EVIDENCE_COUNT` / `RESULT_EVIDENCE_LIMIT` | Quá 2 ảnh mới. |
| E10 | A3 | `RESULT_APPEAL_GROUNDS_REQUIRED` | Kháng nghị không kèm ảnh mới và không chỉ ra điểm sai cụ thể — từ chối, không lên Admin. |
| E11 | A5 | `RESULT_NO_SHOW_TOO_EARLY` | Báo vắng mặt trước giờ bắt đầu + 15 phút. |
| E12 | A5 | `RESULT_INCIDENT_CLOSED` | Hồ sơ không còn nhận báo sự cố. |
| E13 | 1 | `RESULT_OBJECT_LOSER_ONLY` | Người phản đối không thuộc đội bị xử thua; người đội thắng thấy sai tỉ số thì gửi bản khai của mình. |
| E14 | A9 | `RESULT_INCIDENT_LIMIT` | Người này đã báo sự cố một lần trong hồ sơ. |

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-RA-30..41 | Tranh chấp tỉ số hai tầng: tầng 1 luật bằng chứng (code), tầng 2 AI + RAG khi cả hai bên có bằng chứng hợp lệ. |
| BR-RA-42 | Báo sự cố chuyển thẳng Admin; Admin luôn ra kết quả cuối. |
| BR-RA-38a, D63 | Một người của đội bị xử thua Chấp nhận là chốt, cả kèo đơn và kèo đôi; "Không có kết quả" cần một người của mỗi đội; người được trả thay áp BR-RA-23. |
| — | Nộp bằng chứng 2 giờ, giữ kín tới khi đóng; kháng nghị 6 giờ, tối đa 2 ảnh mới, phải có căn cứ. |
| — | AI phán quyết chỉ nhận văn bản; trích dẫn phải thuộc tập đoạn đã truy hồi; công bố khi độ tin cậy ≥ 0,85. |
| — | AI không quyết định số tiền; chia tiền và điểm luôn do code theo kết quả cuối. |
| — | Admin: SLA 48 giờ, xem trước tác động, xác nhận hai bước; quá SLA không tự chia tiền. |
| — | Quyết định Admin là cuối cùng; sai sót kỹ thuật xử lý qua ticket hỗ trợ và bút toán bù. |
| — | Tiền sân của chủ sân không bị khóa khi tranh chấp kết quả. |
