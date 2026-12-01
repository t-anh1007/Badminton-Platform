---
type: use-case-spec
level: A
status: draft-for-po-review
updated: 2026-11-04
source:
  - docs/product/decision-log.md (D15, D51, D59)
  - docs/product/specs/finance-disputes.md (FIN-10, FIN-11, FIN-14; BR-FIN-11, 13, 16, 17, 18, 19, 21)
  - services/finance-service/src/routes/financeOperations.ts (players/me/withdrawals, providers/me/withdrawals, admin/withdrawals, admin/reconciliation, admin/financial-flows)
  - services/finance-service/src/routes/payments.ts (webhooks/sepay)
  - services/finance-service/src/domain/withdrawal.ts (createWithdrawal, personalWithdrawalFee, reversePendingWithdrawal, settleWithdrawalPayout, confirmManualWithdrawalPayout)
  - services/finance-service/src/domain/outgoingTransfer.ts (handleOutgoingTransfer)
  - services/finance-service/src/domain/reconciliation.ts (assignIncomingEvent, assignOutgoingEvent, markEventOutOfScope, finalizePartialWithdrawal)
  - services/finance-service/src/domain/sepayPayload.ts (mã WD + 12 hex), sepayWebhook.ts (tiền vào không khớp)
  - apps/web/src/components/PersonalWithdrawalModal.tsx, apps/web/src/pages/manage/WithdrawalModal.tsx
  - apps/web/src/components/FinanceAdminPanel.tsx, apps/web/src/components/AdminFinanceFlows.tsx
---

# UC12 — Rút tiền và xử lý rút, đối soát SePay

Gộp phần gửi yêu cầu rút của UC12 (Người chơi, Chủ sân) và UC30 (Admin xử lý rút, đối soát SePay,
xem dòng tiền). Xem số dư và nạp tiền thuộc UC12_1, UC12_2 (nạp tiền xem UC11 A5).

## 1. Use case ID

UC12 (kèm UC30)

## 2. Use case name

Rút tiền và xử lý rút, đối soát SePay

## 3. Mô tả

Người chơi hoặc Chủ sân yêu cầu rút tiền từ ví về tài khoản ngân hàng. Số tiền được chuyển sang
phần **tạm giữ**, yêu cầu vào hàng chờ của Admin. SePay không có API chi hộ, nên Admin **chuyển khoản
tay** với nội dung là mã rút do hệ thống sinh. Khi ngân hàng báo tiền ra, SePay gửi webhook và hệ thống
tự khớp theo **mã và số tiền**. Giao dịch không khớp vào **hàng chờ đối soát** để Admin xử lý, bảo đảm
mọi khoản tiền qua ngân hàng đều được giải trình.

## 4. Tiền điều kiện

- Người dùng đã đăng nhập và có vai trò tương ứng: Người chơi rút từ **ví cá nhân**, Chủ sân rút từ
  **ví kinh doanh** (phần doanh thu đã sang khả dụng).
- Số dư khả dụng của ví ≥ số tiền rút, và số tiền rút ≥ 10.000đ.
- Ví đó chưa có yêu cầu rút nào đang xử lý.
- Với phần Admin: có yêu cầu rút đang xử lý hoặc giao dịch SePay chưa khớp.

## 5. Hậu điều kiện

- **Sau khi gửi:** yêu cầu `Chờ chi` kèm mã rút; số dư khả dụng giảm, phần tạm giữ tăng; Admin nhận
  thông báo.
- **Chi thành công:** yêu cầu `Đã chi`; phần tạm giữ giảm; sổ cái ghi đúng một bút toán `payout`;
  người yêu cầu nhận thông báo; phát `PayoutCompleted`.
- **Hủy hoặc từ chối:** yêu cầu `Đã từ chối` (hủy được ghi lý do "Chủ ví hủy yêu cầu"); phần tạm giữ
  trở lại khả dụng; phí rút (nếu có) được hoàn.
- **Luôn đúng:** sổ cái chỉ ghi thêm; khoản đã chi thật không bao giờ được hoàn về ví; mọi thao tác
  của Admin lên tiền đều ghi nhật ký kiểm toán kèm lý do.

## 6. Actor chính

- Người chơi, Chủ sân (gửi và hủy yêu cầu rút).
- Admin (chi tiền, từ chối, đối soát, xem dòng tiền).

## 7. Actor phụ

- **HTTT SePay:** gửi webhook giao dịch tiền ra, tiền vào, có chữ ký HMAC-SHA256.

## 8. Quan hệ

- UC12: `<<extend>>` Hủy yêu cầu rút đang chờ.
- UC30: `<<extend>>` Từ chối yêu cầu rút · Ghi nhận chi ngoài SePay · Chốt yêu cầu chi một phần ·
  Xem dòng tiền và sổ cái nền tảng.
- Đối soát giao dịch SePay: `<<extend>>` Gán tiền vào cho người dùng · Gán tiền ra cho yêu cầu rút ·
  Đánh dấu ngoài phạm vi.
- Liên quan UC11: giao dịch tiền vào không khớp của UC11 được xử lý ở hàng chờ đối soát của use case này.

## 9. Basic flow — Rút tiền, webhook khớp tự động

| Người dùng / Admin | Hệ thống |
|---|---|
| 1. **Người dùng** mở ví, chọn **Rút tiền**. | 2. Hiển thị số dư khả dụng; với ví cá nhân hiển thị thêm hạn mức miễn phí còn lại trong ngày. |
| 3. Nhập số tiền, mã ngân hàng, số tài khoản, tên chủ tài khoản; gửi yêu cầu. | 4. Trong một giao dịch có khóa ví: kiểm số tiền tối thiểu, không có yêu cầu đang xử lý, số dư khả dụng đủ. |
| | 5. Tạo yêu cầu `Chờ chi` với mã rút dạng `WD` + 12 ký tự; chuyển số tiền từ khả dụng sang tạm giữ (không sinh bút toán, vì tổng tài sản không đổi). |
| | 6. Thông báo cho Admin và người yêu cầu. |
| 7. **Admin** mở hàng chờ rút, xem tài khoản nhận và mã rút, có thể mở mã QR điền sẵn thông tin. | |
| 8. Chuyển khoản tay từ tài khoản nền tảng, nội dung là mã rút. | |
| | 9. **SePay** gửi webhook tiền ra; hệ thống kiểm chữ ký, bỏ qua nếu giao dịch đã xử lý. |
| | 10. Trích mã rút từ nội dung; yêu cầu còn xử lý và số tiền **bằng đúng phần còn lại** → lưu giao dịch `Khớp tự động`. |
| | 11. Ghi bút toán `payout` trừ phần tạm giữ; yêu cầu sang `Đã chi`; ghi phân bổ cho giao dịch SePay. |
| | 12. Phát `PayoutCompleted`, thông báo cho người yêu cầu. |

## 10. Alternative flows

| Mã | Điều kiện | Xử lý |
|---|---|---|
| A1 | **Người chơi rút vượt hạn mức** (bước 5) | Miễn phí 1.000.000đ/ngày theo giờ Việt Nam, tính trên các yêu cầu không bị hủy / từ chối. Phần vượt chịu phí 1%, làm tròn tới đồng, **trừ vào số tiền nhận**: ví trừ đủ số yêu cầu, phí ghi `commission` sang ví nền tảng. Ví dụ: hôm nay đã rút 800.000đ, rút thêm 500.000đ → phí 3.000đ, nhận về 497.000đ. |
| A2 | **Chủ sân rút từ ví kinh doanh** | Không tính phí. Chỉ rút phần khả dụng; phần doanh thu đang chờ 24 giờ không rút được. |
| A3 | **Người dùng hủy** khi yêu cầu còn `Chờ chi` | Tạm giữ trở lại khả dụng, hoàn phí nếu có. Yêu cầu đã hủy không tính vào hạn mức ngày. |
| A4 | **Admin từ chối** (bước 7), bắt buộc nhập lý do, xác nhận hai bước | Chỉ khi chưa có khoản chi nào. Tạm giữ trở lại khả dụng, hoàn phí nếu có, ghi kiểm toán, thông báo người yêu cầu. |
| A5 | **Chi từ tài khoản ngoài SePay** (không có webhook), Admin nhập mã tham chiếu / lý do, xác nhận hai bước | Ghi `payout` đúng số tiền còn lại, yêu cầu sang `Đã chi`, ghi kiểm toán. Không tạo giao dịch SePay giả. |
| A6 | **Webhook tiền ra không khớp** (bước 10: sai mã, sai số tiền, hoặc yêu cầu không còn xử lý) | Lưu giao dịch `Chưa khớp`, yêu cầu giữ nguyên, không ghi bút toán. Giao dịch vào hàng chờ đối soát. |
| A7 | **Đối soát: gán tiền ra đúng số còn lại** | Admin chọn yêu cầu, nhập lý do → ghi `payout`, yêu cầu sang `Đã chi`, giao dịch sang `Khớp tay`, ghi kiểm toán. |
| A8 | **Đối soát: chi thiếu** | Ghi `payout` đúng số thực chi; yêu cầu sang `Đã chi một phần`; phần còn lại vẫn tạm giữ (xem mục 13). |
| A9 | **Sau khi chi một phần** | Admin chuyển bù: webhook khớp phần còn lại → `Đã chi`. Hoặc **chốt ở mức đã chi**, có lý do: phần còn lại về khả dụng, yêu cầu sang `Đã chi`, khoản đã chi không hoàn. |
| A10 | **Đối soát: chi vượt** | Tách hai phân bổ: `payout` bằng số còn lại (yêu cầu `Đã chi`) và phần vượt `ngoài phạm vi` kèm lý do (xem mục 13). |
| A11 | **Đối soát: gán tiền vào cho người dùng** | Admin chọn tài khoản, nhập lý do → ghi `topup` đúng số thực nhận vào ví cá nhân, giao dịch sang `Khớp tay`. Không xác nhận booking hộ; người chơi nhận tiền vào ví rồi tự đặt lại. |
| A12 | **Đối soát: đánh dấu ngoài phạm vi** | Admin nhập lý do → giao dịch sang `Ngoài phạm vi`, không sinh bút toán, ghi kiểm toán. |
| A13 | **Admin xem dòng tiền và sổ cái** | Chỉ đọc, theo các nhóm: doanh thu đặt sân, phí nền tảng, hoàn tiền, nạp ví, kèo, rút tiền, thưởng giải, số dư ví, giao dịch ngân hàng. Có lọc và xem bút toán liên quan. |

## 11. Exception flows

| Mã | Bước | Mã lỗi | Mô tả / xử lý |
|---|---|---|---|
| E1 | 3 | `VALIDATION_ERROR` | Số tiền sai định dạng, thiếu thông tin tài khoản, hoặc Admin bỏ trống lý do. |
| E2 | 4 | `MIN_WITHDRAWAL` | Số tiền dưới 10.000đ. |
| E3 | 4 | `WITHDRAWAL_PENDING` | Ví đã có yêu cầu đang xử lý (kể cả `Đã chi một phần`). |
| E4 | 4 | `INSUFFICIENT_AVAILABLE` | Số dư khả dụng không đủ. |
| E5 | 4 | `FORBIDDEN` | Sai vai trò với loại ví (vd chỉ có vai Người chơi mà gọi rút ví kinh doanh). |
| E6 | A3, A4 | `WITHDRAWAL_NOT_FOUND` | Không có yêu cầu, hoặc yêu cầu không thuộc người gọi / loại ví này. |
| E7 | A3, A4 | `WITHDRAWAL_NOT_PENDING` | Yêu cầu không còn `Chờ chi`, kể cả đã chi một phần. |
| E8 | A3, A4 | `PAYOUT_ALREADY_RECORDED` | Yêu cầu đã có khoản chi, không được hoàn tác. |
| E9 | 9 | `INVALID_WEBHOOK_SIGNATURE` | Chữ ký webhook sai hoặc thiếu; không xử lý. |
| E10 | A5, A7, A8, A10 | `WITHDRAWAL_NOT_PAYABLE` | Yêu cầu đã `Đã chi` hoặc `Đã từ chối`. |
| E11 | A9 | `WITHDRAWAL_NOT_PARTIAL` | Yêu cầu không ở trạng thái đã chi một phần. |
| E12 | A7–A12 | `EVENT_NOT_UNMATCHED` | Giao dịch đã được xử lý (hai Admin thao tác cùng lúc). |
| E13 | A7, A11 | `WRONG_DIRECTION` | Gán sai hướng tiền. |
| E14 | A11 | `USER_WALLET_NOT_FOUND` | Không tìm thấy ví cá nhân của người được gán. |

## 12. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-FIN-21 (D59) | Người chơi rút từ **toàn bộ số dư khả dụng**, không phân biệt nguồn tiền; miễn phí 1.000.000đ/ngày, phần vượt phí 1% trừ vào tiền nhận; hủy / từ chối hoàn cả phí. |
| BR-FIN-16 | Tạo, hủy, từ chối chỉ chuyển giữa khả dụng và tạm giữ, không sinh bút toán; chỉ khi tiền thật rời hệ thống mới ghi `payout`. |
| BR-FIN-11 | Tiền ra khớp theo số tiền cộng nội dung; không khớp thì không tự chuyển trạng thái. |
| BR-FIN-19 | Chỉ từ chối khi chưa có khoản chi; đã chi dù một phần thì phải đi tiếp tới `Đã chi`. |
| BR-FIN-17 | Mỗi giao dịch SePay được giải trình trọn vẹn: tổng các phân bổ bằng đúng số tiền giao dịch. |
| BR-FIN-18 | Tổng tiền vào trừ tiền ra (loại giao dịch ngoài phạm vi) bằng tổng số dư mọi ví. |
| BR-FIN-13 | Mọi thao tác của Admin lên tiền đều ghi kiểm toán append-only kèm lý do bắt buộc. |
| D51 | Chi ngoài SePay: bắt buộc tham chiếu / lý do, xác nhận hai bước, không tạo giao dịch SePay giả. |
| — | Mỗi ví chỉ một yêu cầu đang xử lý; tối thiểu 10.000đ cho cả hai loại ví. |
| — | Webhook trùng được bỏ qua theo mã giao dịch của SePay. |

## 13. Giới hạn hiện tại

Các điểm dưới đây **suy ra từ code, chưa tái hiện trên môi trường chạy**.

| Mã | Giới hạn | Nguồn |
|---|---|---|
| G1 | Màn hình đối soát chỉ liệt kê yêu cầu có **phần còn lại bằng đúng số tiền giao dịch**. Vì vậy A8 (chi thiếu) và A10 (chi vượt) có ở API và có test backend, nhưng **chưa thao tác được trên giao diện**; từ đó `Đã chi một phần` và "Chốt mức đã chi" (A9) cũng chưa đạt được khi dùng giao diện. | `FinanceAdminPanel.tsx:218`, `reconciliation.ts:47` |
| G2 | Người dùng hủy đúng lúc Admin vừa chuyển tiền: giao dịch tiền ra không còn yêu cầu nào để gán, chỉ còn cách đánh dấu ngoài phạm vi. Tiền đã rời tài khoản nền tảng và phải xử lý ngoài hệ thống. | `outgoingTransfer.ts:17`, `reconciliation.ts:43` |
| G3 | Chốt ở mức đã chi không hoàn phí rút, dù phí được tính trên toàn bộ số tiền yêu cầu. | `reconciliation.ts:84` |
| G4 | Khi chốt một phần, thông báo luôn gửi theo vai Chủ sân, kể cả yêu cầu từ ví người chơi. | `reconciliation.ts:110` |
| G5 | Thông tin tài khoản nhận chỉ được kiểm không trống; hệ thống không xác minh mã ngân hàng hoặc tên chủ tài khoản. | `withdrawal.ts:53` |

PO chốt 2026-11-04: tài liệu mô tả theo code, nên A8, A9, A10 được giữ theo năng lực backend kèm giới hạn G1.

Ghi chú kỹ thuật: cột `withdrawable` vẫn còn trong ví và vẫn được code cập nhật cho dữ liệu cũ, nhưng không
còn dùng để kiểm điều kiện rút. Sự kiện `PayoutCompleted` được phát nhưng hiện chưa có service nào tiêu thụ.
