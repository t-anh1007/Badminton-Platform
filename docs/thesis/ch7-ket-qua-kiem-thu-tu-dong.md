---
type: test-evidence
updated: 2026-11-06
scope: kiểm thử tự động (unit + integration), chưa gồm E2E Playwright
environment: máy local Windows, Docker (PostgreSQL, Redis, RabbitMQ, MinIO), Node v22.18.0, vitest
logs: ai-notes/test-*-2026-11-06.log (gitignored)
---

# Kết quả kiểm thử tự động — chạy ngày 06/11/2026

## Tổng hợp

| Phần | Lệnh | File test | Test pass | Bỏ qua | Fail | Thời gian |
|---|---|---|---:|---:|---:|---:|
| Web App (`apps/web`) | `npm test -w apps/web` | 60 | 258 | 0 | 0 | 66,4 s |
| account-service | `npm test -w services/account-service` | 16 | 61 | 2 | 0 | 10,2 s |
| venue-booking-service | `npm test -w services/venue-booking-service` | 22 | 169 | 0 | 0 | 12,0 s |
| finance-service | `npm test -w services/finance-service` | 19 (+1 bỏ qua) | 138 | 4 | 0 | 44,1 s |
| matchmaking-service | `npm test -w services/matchmaking-service` | 42 (+2 bỏ qua) | 339 | 5 | 0 | 106,2 s |
| community-service | `npm test -w services/community-service` | 5 (+1 bỏ qua) | 28 | 1 | 0 | 8,5 s |
| **Backend (5 service)** | | **104 (+4)** | **735** | **12** | **0** | |
| **Toàn hệ thống** | | **164 (+4)** | **993** | **12** | **0** | |

`api-gateway` không có test riêng (chỉ chuyển tiếp request).

## Ghi chú về các test bỏ qua

- `account-service/test/adminAccounts.test.ts`: 2 test `it.skip` (AC-ACC-08-3, AC-ACC-08-4) — kịch bản khóa chủ sân,
  kiểm ở phía venue-booking-service.
- `community-service`, `matchmaking-service` `test/g0Database.test.ts`: chỉ chạy khi đặt `P2_G0_DATABASE_GATE=1`
  (cổng kiểm tra cấu trúc CSDL của giai đoạn 2).
- Các file bỏ qua còn lại ở finance-service và matchmaking-service là test có điều kiện tương tự (chưa liệt kê
  chi tiết từng file).

## Loại kiểm thử

- **Web App:** vitest + Testing Library (component, trang, luồng giao diện, gọi API giả lập).
- **Backend:** vitest + supertest, chạy với **PostgreSQL, RabbitMQ, Redis thật** trong Docker: kiểm tra
  route HTTP, quy tắc nghiệp vụ, giao dịch tiền (sổ cái, hoàn tiền, rút tiền, đối soát), outbox và tiêu thụ sự
  kiện, chống trùng khi đồng thời (giữ chỗ, thanh toán), luồng kết quả trận bằng ảnh.

## Chuẩn bị môi trường đã làm trước khi có kết quả trên

1. Bật Docker Desktop và `npm run infra:up`.
2. Build lại 4 package dùng chung (`shared`, `eventbus`, `object-storage`, `ai`).
3. Áp migration còn thiếu trên CSDL local (`prisma migrate deploy`) cho venue-booking, finance, matchmaking.
4. Sinh lại Prisma Client từ thư mục gốc (`prisma generate --schema …`) — lần chạy đầu lỗi
   `PrismaClientValidationError` do client cũ hơn schema.
5. Cấp quyền `CREATE ON DATABASE khoaluantn` cho `community_svc` trên CSDL local để test community tạo schema
   riêng `community_test`.
6. Xóa 2 mùa giải test sót lại từ lần chạy lỗi đầu tiên ("Mùa 2087", "Kỳ 2095") rồi chạy lại toàn bộ matchmaking.

Lần chạy đầu (trước bước 4–6) có 43 / 33 / 30 test fail ở venue-booking / finance / matchmaking và community không
khởi động được; toàn bộ do môi trường local, không phải lỗi code. Số liệu ở bảng trên là **lần chạy cuối, trọn bộ**.

## Chưa chạy

- **E2E Playwright** (`npm run e2e`, 5 file spec): cần chạy đủ 6 service backend và Web App.
