# Chuẩn bị bài báo NCKH số 3 — Kiến trúc microservice của COURTIN so với monolithic

Lập ngày 13/11/2026. Đây là bản **chuẩn bị**, chưa phải bài viết. Mọi khẳng định về hệ thống bên dưới đều đã đối chiếu với code ở branch `TuanAnh` (commit `f3cbbb1`). Chỗ nào chưa kiểm được thì ghi rõ **[CẦN KIỂM]**.

Nguồn đã đọc:
- `D:\NCKH-KLTN-Paper\Template of Papers for Scientific Research.pdf` (mẫu *IEEE Transactions on AI*, 9 trang).
- `D:\NCKH-KLTN-Paper\Paper_PT_Matching_IEEE_v2.pdf` (bài mẫu Gymini, 7 trang).
- Ảnh *Typical Microservice Architecture* (ByteByteGo).
- `docs/thesis/nckh/huong-dan-viet-bai-nckh.md` (quy tắc của thầy, giọng văn, công cụ dựng file).
- `docs/architecture/system-architecture.md`, `docs/decisions/0002-tech-stack-microservices.md`.
- Code: `services/api-gateway/src/index.ts`, `services/*/src/middleware/auth.ts`, `services/*/src/lib/jwt.ts`, `infra/postgres-init/01-schemas-roles.sql`, `railway.json`, `vercel.json`, `apps/web/src/lib/*Api.ts`, `docs/benchmarks/*`.

---

## 0. Kết luận nhanh

**Chưa thể viết phần Experiment & Result.** Đề tài yêu cầu *so sánh* microservice với monolithic, nhưng COURTIN chỉ có bản microservice. Không có bản monolithic để đo thì mọi con số so sánh đều là suy đoán, mà quy tắc của nhóm là không bịa số liệu.

Có 7 vấn đề phải xử lý trước khi viết. Hội đồng sẽ hỏi trúng các điểm này.

| # | Vấn đề (đã kiểm trong code) | Vì sao nguy hiểm | Đề xuất |
|---|---|---|---|
| 1 | **Không có bản monolithic để so sánh.** | Câu hỏi 4 và 5 của hội đồng ("thiết kế thực nghiệm thế nào", "đánh giá ra sao") không trả lời được. | ~~Dựng bản monolithic từ cùng code.~~ **PO chốt ngày 13/11/2026: chỉ đo microservice.** Thiết kế đã điều chỉnh ở **mục 0b**. Bài không được khẳng định "microservice nhanh hơn / tốt hơn monolithic" bằng số đo của nhóm. |
| 2 | **Gateway thật chỉ làm CORS và định tuyến.** Tài liệu kiến trúc ghi gateway "verify JWT, rate-limit, helmet", nhưng `services/api-gateway/src/index.ts` (63 dòng) chỉ có CORS allowlist, `/health` và proxy. Cả repo **không có** rate-limit và helmet. | Nếu bài ghi "gateway xác thực tập trung, chống DDoS" thì sai so với hệ thống. Hội đồng hỏi "rate-limit cấu hình bao nhiêu request/phút?" là lộ. | Mô tả đúng như code: JWT được verify **ở từng service**. Nếu muốn có rate-limit thì phải thêm vào code trước khi đo, rồi ghi rõ trong bài là đã thêm. |
| 3 | **[ĐÃ KIỂM R1 ngày 13/11: REST đi qua gateway; WebSocket nhiều khả năng đi thẳng tới matchmaking, xem 11.3.]** **Frontend có thể đang gọi thẳng từng service, bỏ qua gateway.** `apps/web/src/lib/accountApi.ts:2` dùng `VITE_ACCOUNT_URL ?? '/api/account'`, và `.env.example:72` ghi "Vercel/Vite production: đặt URL public của service". `vercel.json` không có rewrite `/api`. | Nếu production đặt các biến `VITE_*_URL` thì cả 5 service đều mở công khai ra Internet. Khi đó luận điểm "một cửa vào duy nhất" sai, và attack surface lớn hơn monolithic. | **[CẦN KIỂM]** biến môi trường trên Vercel và danh sách public domain của từng service trên Railway. Ghi đúng thực tế vào bài. Đây là phát hiện thật, có giá trị, nên giữ lại thay vì giấu. |
| 4 | **Không có pipeline CI/CD.** Repo không có `.github/workflows`. Deploy là Railway tự build khi push (Nixpacks, **không dùng Docker** ở production) và Vercel tự build frontend. Docker chỉ dùng cho hạ tầng local (`docker-compose.infrastructure.yml`). | Đề tài ghi "Docker, CI/CD". Nếu bài khẳng định "container hóa từng service" thì sai. | Mô tả đúng: "continuous deployment theo git push, build bằng Nixpacks". Nếu muốn đo Docker thì phải viết Dockerfile cho cả hai bản (micro và mono) và ghi là chỉ dùng cho thí nghiệm. |
| 5 | **Triển khai chưa thật sự độc lập.** `railway.json` có `buildCommand: npm run build --workspaces`, tức là mỗi service build **toàn bộ** monorepo. CLAUDE.md ghi rõ: lỗi type ở `apps/web` làm fail cả deploy backend. | Đây là bằng chứng ngược với luận điểm "triển khai độc lập". Hội đồng thích kết quả trung thực kiểu này, nhưng phải nói ra trước. | Đưa vào bài như một phát hiện: "monorepo dùng chung build làm mất một phần lợi ích triển khai độc lập". Đo được bằng chỉ số ở mục 3.1. **[CẦN KIỂM]** cấu hình *watch paths* của từng service trên Railway. |
| 6 | **Một PostgreSQL dùng chung, cô lập bằng schema.** Local có role riêng cho từng schema, không có quyền USAGE sang schema khác (`01-schemas-roles.sql`). Nhưng chính file đó ghi Railway có thể không cho `CREATE ROLE`. | Nếu trên Railway cả 5 service dùng chung một user DB thì "cô lập dữ liệu" chỉ đúng ở local. | **[CẦN KIỂM]** các `*_DATABASE_URL` trên Railway dùng user nào. Thí nghiệm bảo mật nên chạy ở local (nơi có role riêng) và ghi rõ điều này. |
| 7 | **Số liệu hiệu năng cũ không dùng được.** 635 req/s và p95 196 ms (20/08/2026) đo ở **dev mode** (`tsx watch`), trên code cũ, chỉ đo `/health`, không có bản đối chứng. | Bài mẫu Gymini được đánh giá cao chính vì mọi số đều truy được về script và dữ liệu. | Đo lại bằng build production (`node dist`), trên commit cố định, cho cả hai bản, mỗi cấu hình 5 lần. Giữ lại harness `docs/benchmarks/load.mjs` và `ws-bench.mjs` để làm khung. |

Ngoài ra có hai ràng buộc của thầy ảnh hưởng trực tiếp đến đề tài này:
- **Chỉ 1 câu hỏi nghiên cứu (RQ).** Đề tài có 4 khía cạnh. Cách xử lý: 1 RQ, trả lời bằng 4 nhóm thước đo (mục 1.3).
- **Tối đa 5 trang, tối đa 15 tài liệu tham khảo.** Bốn khía cạnh trong 5 trang là rất chật. Khuyến nghị đo kỹ hiệu năng và khả năng mở rộng; triển khai và bảo mật trình bày bằng bảng phân tích có số đếm được kiểm chứng.

---

## 0b. Thiết kế điều chỉnh: chỉ đo microservice (PO chốt 13/11/2026)

Mục này **thay thế** các phần nói về bản monolithic ở mục 1.3, 3, 4.1 và 8. Chỗ nào bên dưới còn cột "Monolithic" thì đọc theo quy tắc ở 0b.2.

### 0b.1 Hệ quả với bài báo

- **Không có biến đối chứng đo được.** Bài không được viết các câu như "microservice đạt throughput cao hơn monolithic X%". Những câu kiểu này chỉ được viết khi trích dẫn kết quả của nghiên cứu khác, và phải ghi rõ đó là kết quả của họ.
- Bài chuyển từ *so sánh có kiểm soát* sang **đánh giá thực nghiệm một hệ thống microservice đang chạy thật**: đo xem kiến trúc này **mang lại gì** và **tốn bao nhiêu**. Phần so sánh với monolithic chỉ là **phân tích**, chia làm hai loại có ghi nhãn rõ (0b.2).
- Đây là thiết kế hợp lệ, nhưng hội đồng gần như chắc chắn sẽ hỏi "sao không dựng monolithic để so?". Câu trả lời trung thực: "Phạm vi bài là đo chi phí và lợi ích của kiến trúc trên hệ thống thật. So sánh có kiểm soát với một bản monolithic là hướng phát triển." Câu này phải có trong phần Limitations và Conclusion.

### 0b.2 Ba loại bằng chứng, phải ghi nhãn trong bài

Giống bảng nguồn gốc dữ liệu (Table I) của bài Gymini, mỗi con số trong bài thuộc đúng một loại:

| Nhãn | Nghĩa | Ví dụ | Được dùng để nói gì |
|---|---|---|---|
| **Measured** | Đo trên COURTIN bằng script, có dữ liệu thô | p95 latency, throughput, overhead của gateway, speedup khi nhân bản, thời gian phục hồi | Khẳng định về COURTIN |
| **Analytical** | Suy ra từ code, cấu hình hoặc định nghĩa, cho một monolithic **giả định** | Monolithic dùng 1 user DB thì *B* = 90/90; monolithic thì mọi thay đổi backend đều redeploy cả khối | Chỉ để đối chiếu, phải viết "by construction" hoặc "under the assumption that…" |
| **Reported** | Lấy từ tài liệu đã công bố | Blinowski et al.: trên một máy, monolithic nhanh hơn | Đặt kết quả của nhóm vào bối cảnh, không trộn với số của nhóm trong cùng một cột bảng |

### 0b.3 Câu hỏi nghiên cứu (thay mục 1.3)

> **RQ.** *What does the microservice architecture of COURTIN, a production badminton platform, provide and cost in deployment independence, security isolation, request performance, and horizontal scalability, as measured on the running system?*

### 0b.4 Mốc so sánh nằm bên trong chính hệ thống microservice

Không có monolithic, nhưng vẫn có baseline. Baseline lấy từ bên trong hệ thống. Mỗi khía cạnh có một cặp "có / không có" đo được:

| Khía cạnh | Điều kiện đo | Mốc so sánh (baseline) | Cho biết gì |
|---|---|---|---|
| Hiệu năng: chi phí phân tán | Request qua gateway | Cùng request **gọi thẳng service** (bỏ gateway) | Δ<sub>gw</sub>: giá của một bước nhảy mạng (công thức (3)) |
| Hiệu năng: gọi chéo service | Danh sách kèo kèm booking qua **batch API** (1 lời gọi) | Cùng dữ liệu nhưng gọi **từng kèo một** (N lời gọi), cách code cũ trước tối ưu | Chi phí giao tiếp giữa service và tác dụng của việc gộp lời gọi |
| Hiệu năng: sự kiện bất đồng bộ | Thời gian từ thanh toán đến khi booking chuyển confirmed qua RabbitMQ + outbox | Thời gian phần ghi đồng bộ của cùng luồng | Độ trễ nhất quán cuối (eventual consistency) mà người dùng phải chờ |
| Mở rộng | Matchmaking 2 và 4 bản sao | Matchmaking 1 bản sao | Speedup *S*(*n*), efficiency *E*(*n*) (công thức (4), (5)) |
| Mở rộng có chọn lọc | Chỉ nhân bản service nóng | **Analytical:** RAM nếu phải nhân bản cả 6 tiến trình | RAM tiết kiệm được nhờ nhân bản có chọn lọc (RAM đo thật cho từng tiến trình, phần cộng là phân tích) |
| Cô lập lỗi | Tắt hẳn 1 service (ví dụ community), chạy bộ request mẫu cho 5 nhóm API | Cả 5 service chạy bình thường | Tỉ lệ chức năng vẫn chạy; thời gian phục hồi khi bật lại |
| Bảo mật: cô lập dữ liệu | Dùng role của 1 service truy vấn schema khác | **Analytical:** 1 user DB dùng chung | *B* (công thức (8)), có kết quả chạy thật lỗi `permission denied` |
| Triển khai | Lịch sử git: commit chạm bao nhiêu đơn vị triển khai | **Analytical:** monolithic có *I* = 0 theo định nghĩa | *I* (công thức (7)) |

### 0b.5 Những thí nghiệm bị bỏ

- Bỏ mọi phép đo "micro vs mono cùng tài nguyên" ở mục 3.3 và 3.4.
- Bỏ Fig. 3 dạng "micro so với mono". Thay bằng **throughput theo số bản sao của matchmaking** (1, 2, 4).
- Bỏ mục 4.1 (dựng bản monolithic).
- Kiểm định Mann–Whitney giờ dùng để so các cặp ở 0b.4 (ví dụ qua gateway với gọi thẳng), không dùng để so hai kiến trúc.

### 0b.6 Ba đóng góp (thay mục 8.2)

1. Đánh giá thực nghiệm kiến trúc microservice trên một nền tảng đang chạy production. Có tiền (ví, ledger, SePay), có realtime (Socket.IO) và sự kiện bất đồng bộ (RabbitMQ + outbox).
2. Hai thước đo định lượng cho các khẳng định thường chỉ nêu định tính: chỉ số độc lập thay đổi *I* và bán kính ảnh hưởng khi lộ thông tin đăng nhập *B*. Mỗi thước đo có mốc phân tích cho monolithic.
3. Đo được cả cái giá của kiến trúc (overhead gateway, độ trễ sự kiện, build monorepo dùng chung, attack surface) và lợi ích (cô lập lỗi, cô lập dữ liệu, mở rộng có chọn lọc). Từ đó rút ra khuyến nghị cụ thể cho COURTIN.

### 0b.7 Bảng kết quả trong bài (thay mục 6.3)

| Thành phần | Nội dung |
|---|---|
| TABLE I | Môi trường, dữ liệu seed, commit, công cụ |
| TABLE II | Triển khai và bảo mật: *I*, *B*, cô lập lỗi, số endpoint public, các lớp bảo mật riêng của microservice. Cột: Thước đo · COURTIN (measured) · Monolithic (analytical) |
| TABLE III | Hiệu năng ở 100 người dùng ảo: qua gateway / gọi thẳng / batch / gọi từng kèo. Cột: Kịch bản · Throughput · p50 · p95 |
| Fig. 2 | p95 latency theo số người dùng ảo, 2 đường: qua gateway và gọi thẳng |
| Fig. 3 | Throughput theo số bản sao matchmaking (1, 2, 4), có đường tuyến tính lý tưởng để so |

Phần Related Work vẫn cần Blinowski 2022 và nghiên cứu 2026. Đặt chúng **trong lời văn** (Reported), không đặt vào cùng bảng với số của nhóm.

---

## 1. Template thực sự yêu cầu gì

### 1.1 Đính chính bản đúc kết bạn dán

Bản đúc kết đúng phần lớn, nhưng có 6 chỗ lệch so với file template và quy tắc của thầy:

| Bản đúc kết ghi | Thực tế | Nguồn |
|---|---|---|
| "từ 5–10 trang" | Template không quy định số trang. Nó chỉ ghi "observe the conference page limits". **Thầy quy định tối đa 5 trang.** | Template mục II; `huong-dan-viet-bai-nckh.md` mục 2 |
| Ánh xạ câu hỏi hội đồng vào "Section III MATH", "Section VI GRAPHICS" | Các mục II–X của template là **hướng dẫn trình bày** (cách gõ công thức, cách làm hình), **không phải** khung nội dung bài báo. Câu hỏi hội đồng phải ánh xạ vào các mục của **bài mình viết** (mục 2 bên dưới). | Template, toàn bộ |
| Footnote trang 1 "phải chứa" ngày gửi, đơn vị, email | Thầy đã **gạch bỏ** chú thích trang 1. Bài mẫu Gymini cũng không có. Đơn vị và email đặt dưới tên tác giả. | `huong-dan-viet-bai-nckh.md` mục 2 |
| "Author Biographies kèm ảnh ở cuối bài" | Template ghi "Biographies are often not included in conference-related papers". Bài mẫu Gymini không có. **Bỏ.** | Template trang 8 |
| Nêu "3–4 đóng góp" và nhiều câu hỏi | Thầy quy định **1 RQ**. Bài mẫu Gymini có 4 RQ và 7 trang, chính là bản bị thầy yêu cầu rút gọn. Khuyến nghị **3 đóng góp**. | `huong-dan-viet-bai-nckh.md` mục 2 |
| Đặt tên file hình kiểu `ander1.png` | Chỉ áp dụng khi nộp tạp chí IEEE. Hội nghị của trường không yêu cầu. | Template mục VI-J |

Phần đúng và cần giữ: abstract 150–250 từ, một đoạn, không công thức, không bảng, không viết tắt, không trích dẫn; Impact Statement ≤ 150 từ có số liệu; Index Terms theo thứ tự chữ cái; bảng đánh số La Mã, tiêu đề **trên** bảng; hình ghi "Fig. 1.", chú thích **dưới** hình; trục biểu đồ ghi "Tên đại lượng (đơn vị)"; line art ≥ 600 dpi; không viết rút gọn; "data" số nhiều; dùng "0.25" chứ không ".25"; trích dẫn [1] đặt trước dấu chấm.

### 1.2 Bài mẫu Gymini dạy điều gì

Bài mẫu không mạnh vì kết quả đẹp. Nó mạnh vì **cách tổ chức bằng chứng**. Năm điểm đáng học:

1. **Bảng nguồn gốc dữ liệu (Table I).** Mỗi phần dữ liệu ghi rõ là thật, tổng hợp bằng AI hay sinh bằng code. Bài microservice cũng cần một bảng tương tự: con số nào đo bằng load test, con số nào đếm từ code hoặc git, con số nào lấy từ cấu hình Railway.
2. **Tách khía cạnh đánh giá (Table II).** Mỗi khía cạnh có thước đo riêng và mốc so sánh riêng, và kết quả của khía cạnh này không được dùng làm bằng chứng cho khía cạnh khác. Bài này cần đúng như vậy cho 4 khía cạnh.
3. **Có baseline và có mốc trần/sàn.** Bài mẫu có random, oracle và "worst valid order". Bài này cần monolithic (baseline chính) và một mốc sàn, ví dụ endpoint `/health` không chạm DB để tách phần chi phí do mạng.
4. **Báo cả kết quả âm.** Ví dụ "scorePT v2 ranks below a filter-then-rating baseline". Với đề tài này, tài liệu cho thấy monolithic thường **nhanh hơn** trên một máy (mục 1.4). Nếu đo ra như vậy thì cứ báo, rồi chỉ ra microservice đổi lấy điều gì.
5. **Phần Discussion chia ba:** "What the data support / What holds only under conditions / What the data do not show". Rất hợp với bài kiến trúc, vì kết quả phụ thuộc nhiều vào điều kiện.

Điểm **không nên** học: 4 RQ, 7 trang, bảng 7 cột. Thầy đã yêu cầu sửa các điểm này.

### 1.3 Câu hỏi nghiên cứu duy nhất (đề xuất)

> **Đã thay bằng RQ ở mục 0b.3.** Phần dưới giữ lại để đối chiếu.

> **RQ.** *When the same COURTIN code base is deployed as microservices and as a single monolithic process on the same resources, how do the two deployments differ in deployment independence, security isolation, request performance, and horizontal scalability?*

Bốn khía cạnh là bốn nhóm thước đo của cùng một RQ, không phải bốn RQ.

Phương án hẹp hơn, an toàn hơn cho 5 trang: chỉ giữ hiệu năng và khả năng mở rộng trong RQ. Triển khai và bảo mật đưa vào phần mô tả hệ thống bằng bảng phân tích. **PO chọn** (mục 9).

### 1.4 Tài liệu trên mạng nói gì về đề tài này

Tra ngày 13/11/2026. Mục nào có dấu ✓ là đã thấy DOI hoặc trang gốc. Mục còn lại phải kiểm lại trước khi trích.

- **Blinowski, Ojdowska, Przybyłek (2022)** ✓, *IEEE Access*, vol. 10, pp. 20357–20374, doi: 10.1109/ACCESS.2022.3152803. Kết luận: trên **một máy**, monolithic cho hiệu năng tốt hơn bản microservice. Đây là tài liệu đối chứng quan trọng nhất. Nếu COURTIN đo ra kết quả tương tự thì kết quả của nhóm **khớp với tài liệu**, không phải thất bại.
- **Papadopoulos et al. (2021)** ✓, "Methodological principles for reproducible performance evaluation in cloud computing", *IEEE Trans. Softw. Eng.*, vol. 47, no. 8, doi: 10.1109/TSE.2019.2927908. Đưa ra **8 nguyên tắc** đo hiệu năng lặp lại được: lặp nhiều lần, báo độ biến thiên, mô tả đầy đủ môi trường, báo cả chi phí, chia sẻ script và dữ liệu. Nhóm nên dùng bài này làm "chuẩn phương pháp" cho mục thiết kế thực nghiệm. Hội đồng hỏi "đánh giá thế nào cho khách quan?" thì trả lời bằng 8 nguyên tắc này.
- **arXiv:2608.15668 (2026)**, "An empirical comparison of monolithic and microservices architectures for an e-commerce application". Theo tóm tắt: dùng k6; ở 50 người dùng ảo hai bản tương đương; ở 100 người dùng microservice nhanh hơn. **[CẦN KIỂM]** tác giả và nội dung trên trang gốc.
- **Các nghiên cứu khác** (Spring Petclinic với JMeter; arXiv:1905.07997; arXiv:2203.13878): kết quả trái chiều. Cùng tài nguyên thì monolithic thường thắng về độ trễ; microservice chỉ thắng khi dồn tài nguyên cho đường nóng (hot path) hoặc tải rất cao.
- **Bảo mật:** Hannousse và Yahiouche (2021, *Computer Science Review*), mapping 46 nghiên cứu, cho thấy kiểm soát truy cập và audit được nghiên cứu nhiều nhất. Các tổng quan khác chỉ ra: **càng nhiều service thì attack surface càng lớn**. Đây là đánh đổi phải nêu trong bài, không chỉ nêu lợi ích.
- **Triển khai:** bộ chỉ số DORA (deployment frequency, lead time for changes, change fail rate, failed deployment recovery time) là cách đo chuẩn trong ngành. Nhóm chỉ có một người deploy nên DORA chỉ dùng được một phần (mục 3.1).

Bài học chung từ các nghiên cứu: **kết quả phụ thuộc vào điều kiện đo**. Vì vậy hội đồng sẽ soi phần mô tả môi trường và thiết kế thực nghiệm kỹ hơn phần kết quả.

---

## 2. Năm câu hỏi của hội đồng nằm ở đâu trong bài

Ánh xạ vào **bố cục bài mình viết** (theo mẫu bài 1 đã được thầy duyệt), không phải vào mục của template.

| Câu hỏi hội đồng | Mục trả lời trong bài | Nhóm phải chuẩn bị gì |
|---|---|---|
| 1. Nghiên cứu giải quyết vấn đề gì? | Abstract, Impact Statement, **I. Introduction** (bối cảnh, khoảng trống, RQ, 3 đóng góp) | Bối cảnh: nền tảng đặt sân có tiền (ví, ledger, SePay), realtime (Socket.IO) và AI. Khoảng trống: phần lớn nghiên cứu so sánh dùng ứng dụng mẫu (Petclinic, e-commerce demo), ít nghiên cứu đo trên **một hệ thống thật đã chạy production** với cùng code cho cả hai kiến trúc. Câu RQ ở mục 1.3. |
| 2. Mô hình hay công thức này nghĩa là gì? | **III. System and Method** (kiến trúc + định nghĩa thước đo) | Các công thức ở mục 5: throughput, percentile, overhead của gateway, speedup và efficiency, định luật Little, chỉ số độc lập thay đổi, bán kính ảnh hưởng khi lộ thông tin đăng nhập DB. Mỗi công thức có một câu "đại lượng này cho biết gì". |
| 3. Áp dụng vào đâu trong dự án? | **III** (Fig. 1 kiến trúc) và **IV** (kịch bản đo gắn với luồng nghiệp vụ thật) | Chỉ rõ endpoint nào được đo và thuộc luồng nào: tìm sân (`venue`), danh sách kèo (`matchmaking`), giữ slot → thanh toán → `PaymentCompleted` qua RabbitMQ, kênh Socket.IO ghép kèo. |
| 4. Thu thập dữ liệu, thiết kế thực nghiệm thế nào? | **IV. Experimental Data and Design** | Bảng môi trường (TABLE I), dữ liệu seed, commit cố định, hai bản triển khai, các mức tải, số lần lặp, công cụ (k6 hoặc autocannon), cách thu CPU/RAM. Chi tiết ở mục 4. |
| 5. Đánh giá thực nghiệm ra sao? | **IV** (thước đo, baseline, thống kê) và **V. Results** | Baseline là bản monolithic. Thống kê: trung bình ± độ lệch chuẩn qua 5 lần chạy, khoảng tin cậy 95%, kiểm định Mann–Whitney cho độ trễ. Mốc sàn là `/health`. Chi tiết ở mục 3 và 5. |

---

## 3. Bảng phân tích và so sánh theo 4 khía cạnh

Đây là bảng nhóm yêu cầu. Mỗi dòng ghi: thước đo là gì, đo trong COURTIN bằng cách nào, hiện trạng đã kiểm trong code, và dự đoán. **Dự đoán chỉ là giả thuyết để thiết kế thí nghiệm, không được đưa vào bài như kết quả.**

### 3.1 Triển khai (Deployment)

| Thước đo | Cách đo trong COURTIN | Microservice (hiện trạng đã kiểm) | Monolithic (bản đối chứng) | Giả thuyết |
|---|---|---|---|---|
| Số đơn vị triển khai | Đếm | 6 backend (gateway + 5 service) + 1 frontend | 1 backend + 1 frontend | Không cần đo |
| Thời gian build một thay đổi | Đo `tsc` của 1 service so với toàn bộ, 5 lần | **Hiện tại build toàn monorepo** (`railway.json`) | Build toàn bộ | Nếu sửa `buildCommand` thành build theo service thì micro nhanh hơn. Hiện tại thì gần như bằng nhau. |
| **Chỉ số độc lập thay đổi** *I* (công thức (7)) | Script đọc `git log`: mỗi commit chạm bao nhiêu đơn vị triển khai | Có sẵn dữ liệu: account 41, venue-booking 65, finance 50, matchmaking 89, community 24, gateway 3, web 178 commit (tổng 410, từ 03/08/2026) | Theo định nghĩa, mọi commit backend đều redeploy toàn bộ | Đây là thước đo **có sẵn dữ liệu thật**, không cần dựng gì thêm. Lưu ý: commit chạm `packages/` làm redeploy mọi service phụ thuộc. |
| Bán kính ảnh hưởng khi deploy lỗi | Cố ý deploy một bản lỗi vào 1 service (ví dụ community), đo các luồng khác còn chạy không | Các service khác vẫn chạy; chỉ API của service đó trả 502 (gateway có handler 502) | Cả hệ thống sập | Micro giữ được ~4/5 nhóm chức năng. Đo bằng health probe và một bộ request mẫu. |
| Thời gian khởi động / đánh thức | Đo từ lúc start đến khi `/health` trả 200 | Có cơ chế ngủ khi rảnh và đánh thức (`startWithIdleRelease`, `IDLE_RELEASE_MS` mặc định 300 s) để giảm chi phí Railway | 1 tiến trình | Micro khởi động từng phần nhanh hơn, nhưng tổng thời gian khởi động cả hệ có thể lâu hơn. |
| Chi phí hạ tầng | Hóa đơn Railway theo tháng (**[CẦN KIỂM]** số liệu thật) | 6 service + PG + Redis + RabbitMQ | 1 service + PG + Redis (+ RabbitMQ nếu giữ) | Micro tốn hơn khi chạy 24/7; cơ chế ngủ thu hẹp chênh lệch. |
| Docker / CI/CD | Mô tả | Production dùng **Nixpacks**, không Dockerfile; không có GitHub Actions | — | Không so sánh bằng số, chỉ mô tả đúng hiện trạng. |

Ghi chú DORA: nhóm có thể báo **deployment frequency** theo service (từ lịch sử deploy Railway) và **lead time** (commit → deploy xong). Change fail rate và recovery time cần log sự cố, hiện chưa ghi lại có hệ thống, nên **không báo** hoặc chỉ ghi là hạn chế.

### 3.2 Bảo mật (Security)

#### a) Các lớp bảo mật đang thật sự có trong code

| Lớp | Cơ chế | Vị trí trong code | Có trong monolithic? |
|---|---|---|---|
| L1. Biên mạng | HTTPS do Railway và Vercel cấp; CORS allowlist theo `WEB_ORIGIN` | `api-gateway/src/index.ts` | Có |
| L2. Xác thực người dùng | JWT access token (HS256) + refresh token có `jti` lưu allowlist ở Redis; mật khẩu bcrypt | `account-service/src/lib/jwt.ts`, `lib/password.ts` | Có |
| L3. Verify token **ở từng service** | Mỗi service tự verify JWT | `*/src/middleware/auth.ts` | Chỉ cần 1 lần |
| L4. Khóa tài khoản tức thời | Kiểm tra Redis ở mỗi request, không chờ token hết hạn | `venue-booking-service/src/middleware/auth.ts` | Có |
| L5. Phân quyền theo vai trò | `requireRole` (player / provider / admin) | `*/src/middleware/auth.ts` | Có |
| L6. **Xác thực giữa các service** | Shared secret `X-Internal-Service-Token`, so sánh `timingSafeEqual`, fail-closed (thiếu cấu hình thì trả 503) | `requireInternalService` | **Không cần** (gọi hàm trong cùng tiến trình) |
| L7. **Cô lập dữ liệu theo schema** | Mỗi service một role Postgres, không có USAGE trên schema khác | `infra/postgres-init/01-schemas-roles.sql` (local) | Thường **không có** (một user DB) |
| L8. Xác thực webhook | SePay HMAC-SHA256 | `finance-service/src/domain/sepaySignature.ts` | Có |
| L9. Kiểm tra đầu vào | Zod schema | `*/src/routes/*.ts` | Có |
| L10. Toàn vẹn tài chính | Ledger append-only, khóa dòng `FOR UPDATE` | `finance-service/src/domain/*.ts` | Có |

Kết luận cho bảng so sánh: trong 10 lớp, **3 lớp (L3, L6, L7) chỉ có hoặc chỉ cần ở microservice**. 7 lớp còn lại monolithic cũng có. Viết đúng như vậy, không ghi "microservice có 10 lớp bảo mật".

#### b) Điểm yếu phải ghi (đã kiểm)

- **Không có rate-limit, không có helmet** ở bất kỳ đâu.
- **Một `JWT_SECRET` HS256 dùng chung cho 5 service.** Một service bị lộ secret thì kẻ tấn công ký được token cho cả hệ thống. Cô lập theo service vì vậy **không áp dụng cho xác thực**. Cách khắc phục chuẩn là RS256: chỉ account-service giữ khóa bí mật, các service khác chỉ giữ khóa công khai.
- **Có thể cả 5 service đều mở công khai** (vấn đề 3 ở mục 0) → attack surface lớn hơn monolithic.

#### c) Thí nghiệm bảo mật đo được bằng số

| Kịch bản | Cách làm | Thước đo |
|---|---|---|
| S1. Lộ thông tin đăng nhập DB của một service | Mỗi role service thử SELECT toàn bộ 82 bảng nghiệp vụ của 5 schema | Bán kính ảnh hưởng *B* (công thức (8)). **Đã đo ngày 13/11/2026**, kết quả ở mục 11.2. (Bản trước của tài liệu ghi 90 bảng là đếm sai bằng grep; DB thật và Prisma đều là 82.) |
| S2. Gọi lệnh nội bộ không có token | `curl` các route `/internal` có `requireInternalService` | Tỉ lệ bị từ chối (kỳ vọng 401/503) |
| S3. Token giả / hết hạn / sai loại | Gửi token ký bằng secret khác, token refresh dùng làm access | Tỉ lệ bị từ chối ở mỗi service |
| S4. Khóa tài khoản | Khóa user, gửi lại request ngay bằng token cũ | Thời gian đến khi bị chặn |
| S5. Webhook giả | Gửi webhook SePay sai chữ ký | Tỉ lệ bị từ chối |
| S6. Attack surface | Đếm endpoint và cổng mở ra Internet ở cả hai bản | Số domain/cổng public, số route |

Bộ S2–S5 có thể viết thành test Vitest + Supertest, dùng lại `services/*/test`. Lưu ý quan trọng: S2–S5 cho kết quả **như nhau ở cả hai kiến trúc** (vì cùng code). Giá trị so sánh thật chỉ nằm ở S1 và S6. Bài phải nói rõ điều này.

### 3.3 Hiệu năng (Performance)

| Thước đo | Đơn vị | Cách đo |
|---|---|---|
| Throughput | request/s | k6 hoặc autocannon; mở rộng từ `docs/benchmarks/load.mjs` |
| Độ trễ p50 / p95 / p99 | ms | Như trên |
| Tỉ lệ lỗi | % | Status ≥ 400 hoặc timeout |
| Overhead của gateway | ms | `/api/matchmaking/health` qua gateway trừ `/health` gọi thẳng service (công thức (3)) |
| Băng thông | KB/s vào/ra | k6 có sẵn `data_received` và `data_sent` |
| CPU, RAM | %, MB | `pidusage` hoặc `docker stats`, lấy mẫu mỗi giây cho **từng tiến trình** |
| Độ trễ realtime | ms | `docs/benchmarks/ws-bench.mjs` (RTT Socket.IO) |

Bốn kịch bản đề xuất, đều là luồng thật:

| Mã | Kịch bản | Endpoint | Vì sao chọn |
|---|---|---|---|
| P0 | Mốc sàn, không chạm DB | `/health` | Tách phần chi phí do mạng và proxy |
| P1 | Đọc, một service | Danh sách kèo `/api/matchmaking/matches`; tìm sân `/api/venue/...` | Luồng người chơi dùng nhiều nhất |
| P2 | Đọc, gọi chéo service | Danh sách kèo kèm thông tin booking (đã có batch API giữa matchmaking và venue-booking) | Ở micro là gọi HTTP, ở mono là gọi hàm. Đây là chỗ hai kiến trúc khác nhau thật sự. |
| P3 | Ghi, có sự kiện | Giữ slot → thanh toán bằng ví → `PaymentCompleted` → booking confirmed | Đo cả độ trễ đầu-cuối của sự kiện qua RabbitMQ + outbox |

Mức tải: 10, 50, 100, 200, 400 người dùng ảo. Mỗi mức chạy 60 giây sau 15 giây khởi động (warm-up), lặp 5 lần.

### 3.4 Khả năng mở rộng (Scalability) theo số lượng người dùng

| Thước đo | Cách đo |
|---|---|
| Điểm bão hòa | Số người dùng ảo mà tại đó p95 vượt ngưỡng (ví dụ 500 ms) hoặc lỗi > 1% |
| Speedup *S(n)* và efficiency *E(n)* (công thức (4), (5)) | Chạy 1, 2, 4 bản sao |
| Hiệu quả tài nguyên | Throughput trên mỗi lõi CPU, RAM trên mỗi bản sao |
| Mở rộng có chọn lọc | **Micro:** chỉ nhân bản service nóng (ví dụ matchmaking ×4, các service khác ×1). **Mono:** phải nhân bản cả khối ×4. So sánh throughput **và** tổng RAM tiêu thụ. |

Mở rộng có chọn lọc là lợi thế lý thuyết lớn nhất của microservice. Tài liệu (mục 1.4) cũng nói microservice chỉ thắng khi dồn tài nguyên cho đường nóng. Vì vậy đây là thí nghiệm **quan trọng nhất** của bài.

Điều kiện để làm được: Socket.IO đã có Redis adapter (chia room giữa nhiều bản sao). **[CẦN KIỂM]** các job nền (quét hold hết hạn, giải phóng doanh thu) có chạy trùng khi có nhiều bản sao không. Nếu có thì chỉ bật job ở một bản sao trong lúc đo.

---

## 4. Thiết kế thực nghiệm (để trả lời câu hỏi 4)

### 4.1 Dựng bản monolithic đối chứng

> **Bỏ theo quyết định ngày 13/11/2026** (mục 0b.5). Giữ lại làm hướng phát triển trong phần Conclusion.

Phương án khuyến nghị (gọi là *monolithic build*):
- Một file `ai-notes/` hoặc `experiments/mono/index.ts` tạo **một** Express app, gắn `createApp()` của 5 service vào các tiền tố `/api/account`, `/api/venue`, … Đúng tiền tố mà gateway đang dùng, nên frontend và script đo không phải đổi.
- Prisma: mỗi service đã sinh client vào `node_modules` riêng, nên 5 client cùng tồn tại trong một tiến trình được. Có hai biến thể DB: (a) giữ 5 role như hiện tại, (b) một user chung, đúng kiểu monolithic điển hình. Thí nghiệm S1 dùng (b).
- Gọi chéo service: 18 lời gọi HTTP trong `services/*/src/clients/`. Biến thể công bằng nhất là trỏ URL về chính tiến trình (vẫn đi HTTP qua loopback). Biến thể "monolithic thật" là thay bằng gọi hàm trực tiếp. **Phải ghi trong bài là chọn biến thể nào**, vì kết quả P2 phụ thuộc vào lựa chọn này.
- RabbitMQ: giữ nguyên ở cả hai bản để chỉ thay đổi một biến. Ghi chú trong phần hạn chế là monolithic thật có thể dùng sự kiện trong bộ nhớ.

Cần một quyết định của PO: bản mono đặt ở `ai-notes/` (không vào git) hay ở thư mục `experiments/` (có trong git, giúp người khác lặp lại thí nghiệm). Khuyến nghị đặt trong git, vì template mục X.4 yêu cầu đủ thông tin để lặp lại thí nghiệm.

### 4.2 Bảng môi trường (TABLE I trong bài)

| Mục | Điền |
|---|---|
| Máy chạy hệ thống | CPU (model, số lõi), RAM, ổ đĩa, OS |
| Máy chạy công cụ tải | Nên là **máy khác** cùng mạng LAN. Nếu chung máy thì phải ghi vào phần hạn chế. |
| Phần mềm | Node 22.x, PostgreSQL 16, Redis 7, RabbitMQ 3.13 (đúng theo `docker-compose.infrastructure.yml`), Prisma 5, Express 4 |
| Chế độ chạy | `node dist/index.js` (production build), `NODE_ENV=production`, tắt log debug |
| Commit | Hash cố định của cả hai bản |
| Giới hạn tài nguyên | Nếu dùng Docker: `--cpus` và `--memory` **bằng nhau** cho tổng hai bản. Đây là điều kiện "same resources" trong RQ. |
| Công cụ tải | k6 (phiên bản cụ thể) hoặc autocannon |

### 4.3 Dữ liệu thử nghiệm

- Seed hiện có (`ai-notes/local-seed.ts`) chỉ có 3 cơ sở, quá nhỏ để đo tải. Cần seed lớn hơn, cố định bằng seed ngẫu nhiên. Ví dụ: 50 cơ sở, 200 sân, 1.000 kèo, 2.000 người chơi (giống quy mô đợt đo 20/08). Ghi số lượng vào một bảng trong bài.
- Tài khoản đo: dùng route demo `/api/account/auth/demo` như `ws-bench.mjs`, hoặc tạo trước N token.
- Không dùng dữ liệu người dùng thật. Nếu đo trên production thì chỉ đo endpoint đọc công khai, có báo trước, và không đo các luồng có tiền.

### 4.4 Quy trình chạy (theo 8 nguyên tắc của Papadopoulos)

1. Khởi động lại toàn bộ trước mỗi cấu hình; xóa cache Redis.
2. Warm-up 15 s, sau đó đo 60 s.
3. Mỗi cấu hình (kiến trúc × kịch bản × mức tải × số bản sao) lặp **5 lần**. Đổi thứ tự chạy ngẫu nhiên giữa micro và mono để tránh sai lệch do máy nóng dần.
4. Lưu **dữ liệu thô** (mỗi request một dòng, hoặc JSON tổng hợp của k6) và ghi kèm hash.
5. Script phân tích viết riêng (Python hoặc Node), tính lại mọi con số từ dữ liệu thô.
6. Báo trung bình ± độ lệch chuẩn qua 5 lần chạy và khoảng tin cậy 95%. Độ trễ không phân phối chuẩn nên dùng Mann–Whitney U để so hai kiến trúc.

---

## 5. Công thức và ý nghĩa (để trả lời câu hỏi 2 và 3)

Mỗi công thức kèm câu giải thích "đại lượng này cho biết gì" và "áp dụng ở đâu trong COURTIN". Bài 5 trang chỉ nên giữ **4–6 công thức**. Đánh dấu ★ là khuyến nghị giữ.

| # | Công thức | Ý nghĩa | Áp dụng ở đâu |
|---|---|---|---|
| (1) ★ | *X* = *N*<sub>ok</sub> / *T* | Throughput: số request thành công trong mỗi giây | Mọi kịch bản P0–P3 |
| (2) | *L*<sub>p</sub> = giá trị tại phân vị *p* của độ trễ đã sắp xếp | p95 cho biết 5% người dùng chậm nhất phải chờ bao lâu. Trung bình che mất nhóm này. | P1–P3 |
| (3) ★ | Δ<sub>gw</sub> = *L*<sub>50</sub>(qua gateway) − *L*<sub>50</sub>(gọi thẳng) | Chi phí của một bước nhảy mạng qua gateway. Đây là cái giá cố định của microservice. | P0 |
| (4) ★ | *S*(*n*) = *X*(*n*) / *X*(1) | Speedup khi chạy *n* bản sao | Mục 3.4 |
| (5) ★ | *E*(*n*) = *S*(*n*) / *n* | Hiệu suất mở rộng. *E* = 1 là mở rộng tuyến tính; *E* giảm nghĩa là có điểm nghẽn chung (DB, Redis). | Mục 3.4 |
| (6) | *N* = *X* · *R* (định luật Little) | Số request đồng thời bằng throughput nhân thời gian phản hồi. Dùng để **tự kiểm tra** số đo có nhất quán không. | Kiểm tra chéo kết quả k6 |
| (7) ★ | *I* = (số commit chạm đúng 1 đơn vị triển khai) / (số commit chạm ít nhất 1 đơn vị) | Chỉ số độc lập thay đổi. *I* cao nghĩa là phần lớn thay đổi chỉ cần redeploy một service. | Lịch sử git, mục 3.1 |
| (8) ★ | *B* = (số bảng đọc được bằng thông tin đăng nhập bị lộ) / (tổng số bảng) | Bán kính ảnh hưởng khi lộ thông tin đăng nhập DB của một service | Thí nghiệm S1, mục 3.2 |

Cách trả lời khi hội đồng hỏi "vì sao chọn các công thức này": (1)–(2) là thước đo chuẩn của load test; (4)–(5) là định nghĩa kinh điển về mở rộng; (7) và (8) do nhóm định nghĩa để biến "triển khai độc lập" và "cô lập bảo mật", vốn là các khẳng định định tính, thành con số kiểm chứng được. Hai công thức (7) và (8) chính là **đóng góp phương pháp** của bài.

---

## 6. Ba phần hội đồng soi kỹ nhất

### 6.1 Abstract và Impact Statement

Hội đồng kiểm tra: đọc riêng abstract có biết bài làm gì, trên dữ liệu gì, ra kết quả bao nhiêu không.

Abstract cần đủ 5 ý, mỗi ý 1–2 câu: (1) bối cảnh: nền tảng cầu lông COURTIN có tiền, realtime và AI; (2) câu hỏi: cùng code, hai cách triển khai; (3) cách làm: dựng bản monolithic từ cùng code, đo trên cùng tài nguyên với 4 nhóm thước đo; (4) **kết quả bằng số**, kể cả kết quả bất lợi cho microservice; (5) ý nghĩa: khi nào nên chọn kiến trúc nào.

Không dùng chữ viết tắt trong abstract: viết đầy đủ "application programming interface gateway", "requests per second", "95th percentile latency".

Impact Statement (≤ 150 từ): một con số về "nỗi đau" và một con số về kết quả. Ví dụ dạng câu: "*[X]%* of commits required redeploying only one service, and scaling only the matchmaking service reached *[Y]* requests per second with *[Z]%* less memory than replicating the monolith." Các giá trị X, Y, Z **chỉ điền sau khi đo**.

### 6.2 Research Methodology

Hội đồng kiểm tra: phép so sánh có công bằng không (cùng code? cùng tài nguyên?), có lặp lại được không, mỗi ký hiệu có được định nghĩa không.

Phải có:
- **Fig. 1: sơ đồ kiến trúc của COURTIN**, vẽ lại (không dùng ảnh ByteByteGo vì có bản quyền). Vẽ dọc cho vừa 1 cột, đặt **hai bản cạnh nhau hoặc trên dưới**: micro (gateway → 5 service → 5 schema) và mono (1 tiến trình → cùng DB). Bảng ở mục 7 cho biết thành phần nào trong ảnh mẫu COURTIN có và không có.
- Mô tả cách dựng bản monolithic (mục 4.1). Đây là đoạn quan trọng nhất của bài, vì nó chứng minh phép so sánh công bằng.
- Định nghĩa thước đo (mục 5).
- Không cần pseudocode. Đây là bài kiến trúc, không phải bài thuật toán. Thầy cũng muốn bài ngắn.

### 6.3 Experiments and Results

Hội đồng kiểm tra: có đo thật không, có baseline không, số liệu có độ biến thiên không, kết luận có vượt quá dữ liệu không.

Tối đa 3 bảng + 2 hình trong 5 trang (thầy muốn bảng ≤ 4 cột):

| Thành phần | Nội dung | Cột |
|---|---|---|
| TABLE I | Môi trường và dữ liệu thử nghiệm | Mục, giá trị |
| TABLE II | So sánh triển khai và bảo mật: đơn vị triển khai, *I*, bán kính deploy lỗi, *B*, số endpoint public, các lớp chỉ có ở micro | Thước đo, Micro, Mono |
| TABLE III | Hiệu năng ở một mức tải đại diện (ví dụ 100 người dùng ảo): throughput, p50, p95, lỗi, CPU, RAM | Thước đo, Micro, Mono, chênh lệch [95% CI] |
| Fig. 2 | p95 latency theo số người dùng ảo, 2 đường (micro, mono), thanh sai số ±1 SD. Trục: "Virtual users", "95th percentile latency (ms)" | — |
| Fig. 3 | Throughput theo số bản sao: micro (chỉ nhân matchmaking) và mono (nhân cả khối). Trục: "Replicas", "Throughput (requests/s)" | — |

Mỗi bảng và hình có một đoạn giải thích 2–4 câu bên dưới, **do nhóm viết**: cho thấy gì → con số đáng chú ý → nghĩa là gì cho COURTIN.

---

## 7. So sánh ảnh *Typical Microservice Architecture* với COURTIN

Dùng bảng này để vẽ Fig. 1 trung thực, và để trả lời nếu hội đồng hỏi "hệ thống của em có service registry không?".

| Thành phần trong ảnh mẫu | COURTIN có không | Thực tế |
|---|---|---|
| Client (Web, Mobile, PC) | Một phần | Chỉ có web React (responsive), không có app mobile hay desktop |
| CDN | Có, cho frontend | Vercel edge phục vụ bản build tĩnh. Ảnh lưu trên Cloudflare R2, đọc bằng signed URL. |
| Load Balancer | Do nền tảng lo | Proxy biên của Railway. Nhóm không tự cấu hình load balancer. |
| API Gateway | Có, nhưng mỏng | Chỉ CORS và định tuyến (vấn đề 2). Có thể bị bỏ qua (vấn đề 3). |
| Identity Provider | Có, dạng service nội bộ | `account-service` phát hành JWT; có đăng nhập Google OAuth (`VITE_GOOGLE_OAUTH_CLIENT_ID`) |
| Domain / Service | Có | 5 service theo domain: account, venue-booking, finance, matchmaking, community |
| REST API | Có | Express REST, kèm Socket.IO ở matchmaking và finance realtime |
| DB A / DB B | Một phần | **Một** PostgreSQL, 5 schema. Không phải 5 database vật lý. |
| Service Registry & Discovery | **Không** | URL cố định qua biến môi trường (`*_SERVICE_URL`), dùng mạng nội bộ của Railway |
| Management | **Không có thành phần riêng** | Dashboard Railway. Không có Prometheus hay tracing phân tán. |
| (không có trong ảnh) Message broker | **Có** | RabbitMQ topic exchange + outbox pattern + consumer idempotent |
| (không có trong ảnh) Cache / lock | **Có** | Redis: allowlist refresh token, khóa tài khoản, Socket.IO adapter |

Điểm khác đáng nêu trong bài: COURTIN dựa vào **sự kiện bất đồng bộ** (RabbitMQ + outbox) để giữ nhất quán giữa đặt sân, tài chính và ghép kèo. Ảnh mẫu không vẽ thành phần này, nhưng đây lại là cái giá lớn nhất của việc tách service (ADR 0002 ghi rõ đây là "rủi ro kỹ thuật lớn nhất").

---

## 8. Danh sách việc phải có trước khi viết

### 8.1 Bằng chứng bắt buộc

- [ ] ~~Bản monolithic build~~ (đã bỏ). Thay bằng: cách chạy gọi thẳng service bỏ qua gateway; cách chạy 1/2/4 bản sao matchmaking; kịch bản tắt 1 service.
- [x] Đường gọi từng kèo một **vẫn còn**: `GET /internal/bookings/:id/match-context` (lẻ) và `POST /internal/bookings/match-contexts` (batch), xem `services/matchmaking-service/src/clients/venueBooking.ts`. Cặp so sánh batch / gọi lẻ đo trực tiếp được, không phải viết thêm code.
- [ ] Script seed dữ liệu lớn, có seed cố định.
- [ ] Script tải (k6 hoặc autocannon) cho P0–P3, có tham số mức tải và số lần lặp.
- [ ] Script thu CPU/RAM theo tiến trình.
- [ ] Dữ liệu thô của mọi lượt chạy, kèm hash commit và thời điểm chạy.
- [ ] Script phân tích tính lại **mọi con số** trong bài từ dữ liệu thô.
- [ ] Script tính *I* từ `git log`.
- [ ] Kết quả thật của thí nghiệm S1 (truy vấn chéo schema bị từ chối) và S2–S5.
- [ ] Kết quả kiểm tra [CẦN KIỂM]: biến `VITE_*_URL` trên Vercel; public domain của từng service; user DB trên Railway; watch paths của Railway.
- [ ] Hình vẽ bằng script, SVG → PNG 600 dpi, rộng 1 cột (dùng lại `ai-notes/nckh-paper/make-figs.mjs`).

### 8.2 Dàn ý 5 trang

| Mục | Độ dài | Nội dung |
|---|---|---|
| Abstract, Impact, Index Terms | ~0,4 trang | Mục 6.1 |
| I. Introduction | ~0,6 | Bối cảnh, khoảng trống, RQ, 3 đóng góp |
| II. Related Work | ~0,4 | Blinowski 2022; nghiên cứu 2026 dùng k6; tổng quan bảo mật microservice; nguyên tắc đo của Papadopoulos |
| III. System and Method | ~0,9 | Fig. 1; cách dựng bản monolithic; công thức (1), (3), (4), (5), (7), (8) |
| IV. Experimental Data and Design | ~0,9 | TABLE I; dữ liệu; kịch bản; mức tải; số lần lặp; thống kê |
| V. Results | ~1,3 | TABLE II, TABLE III, Fig. 2, Fig. 3 |
| VI. Discussion and Conclusion | ~0,5 | Ba nhóm: dữ liệu ủng hộ gì / chỉ đúng trong điều kiện nào / chưa chứng minh được gì. Hạn chế. |
| References | ~0,3 | ≤ 15 |

Ba đóng góp đề xuất:
1. Một phép so sánh có kiểm soát: cùng code, cùng tài nguyên, chỉ khác cách triển khai, trên một hệ thống đã chạy production.
2. Hai thước đo định lượng cho các khẳng định thường chỉ nêu định tính: chỉ số độc lập thay đổi *I* và bán kính ảnh hưởng khi lộ thông tin đăng nhập *B*.
3. Kết quả đo, kể cả kết quả bất lợi cho microservice, kèm khuyến nghị cụ thể cho COURTIN (build theo service, RS256, rate-limit, chỉ mở gateway ra Internet).

### 8.3 Tài liệu tham khảo ứng viên (≤ 15)

Chưa trích được ngay. Phải mở trang gốc kiểm từng tài liệu.

| # | Tài liệu | Trạng thái |
|---|---|---|
| 1 | G. Blinowski, A. Ojdowska, A. Przybyłek, "Monolithic vs. microservice architecture: A performance and scalability evaluation," *IEEE Access*, vol. 10, pp. 20357–20374, 2022, doi: 10.1109/ACCESS.2022.3152803 | ✓ đã thấy DOI |
| 2 | A. V. Papadopoulos et al., "Methodological principles for reproducible performance evaluation in cloud computing," *IEEE Trans. Softw. Eng.*, vol. 47, no. 8, 2021, doi: 10.1109/TSE.2019.2927908 | ✓ đã thấy DOI, cần số trang |
| 3 | arXiv:2608.15668 (2026), so sánh monolithic và microservice cho e-commerce | Cần tên tác giả |
| 4 | A. Hannousse, S. Yahiouche, "Securing microservices and microservice architectures: A systematic mapping study," *Computer Science Review*, 2021 | Cần vol, DOI |
| 5 | Tổng quan bảo mật giữa các service, *IEEE Access*, 2024 (Haindl et al.) | Cần kiểm |
| 6 | N. Dragoni et al., "Microservices: Yesterday, today, and tomorrow," 2017 | Cần kiểm |
| 7 | C. Richardson, *Microservices Patterns*, Manning, 2018 (outbox, saga) | Cần kiểm |
| 8 | S. Newman, *Building Microservices*, 2nd ed., O'Reilly, 2021 | Cần kiểm |
| 9 | N. Forsgren, J. Humble, G. Kim, *Accelerate*, 2018 (chỉ số DORA) hoặc báo cáo DORA 2024 | Cần kiểm |
| 10 | J. D. C. Little, "A proof for the queuing formula L = λW," *Oper. Res.*, 1961 | Cần kiểm |
| 11 | OWASP API Security Top 10, 2023 | Cần kiểm |

Thầy muốn tài liệu mới, gần 2026. Nên tìm thêm 2–3 bài 2024–2026 trên IEEE Xplore hoặc arXiv thay cho sách cũ.

---

## 9. Câu hỏi cần PO quyết định

1. ~~**Bản đối chứng monolithic.**~~ **Đã chốt 13/11/2026: chỉ đo microservice** (mục 0b).
2. **Phạm vi RQ:** (A) 1 RQ bao 4 khía cạnh, đo kỹ hiệu năng và mở rộng, triển khai và bảo mật bằng TABLE II **(Khuyến nghị)** · (B) chỉ hiệu năng và mở rộng.
3. **Điểm yếu bảo mật (không có rate-limit, JWT secret dùng chung):** (A) giữ nguyên, báo trung thực trong bài như phát hiện **(Khuyến nghị nếu hạn gấp)** · (B) sửa trước rồi mới đo, ghi rõ trong bài.
4. **Nơi đo:** (A) local, hai máy cùng LAN, giới hạn tài nguyên bằng Docker **(Khuyến nghị)** · (B) Railway (gần production hơn nhưng tốn tiền và không kiểm soát được tài nguyên).
5. **Hạn nộp bài này** là ngày nào? Dựng bản mono và chạy đủ thí nghiệm cần khoảng 3–5 ngày.
6. **Tên hệ thống trong tiêu đề:** dùng "COURTIN" như bài 1? Tiêu đề gợi ý: *Microservices for a Badminton Court Booking Platform: A Controlled Comparison with a Monolithic Build of the Same Code*.

---

## 11. Kết quả đã đo (13/11/2026, nhãn Measured)

Script và dữ liệu thô nằm ở `ai-notes/nckh-microservice/` (thư mục này không vào git). Chạy lại bằng các lệnh ghi ở đầu mỗi script.

### 11.1 Chỉ số độc lập thay đổi *I*

Script `change-independence.mjs` → `out/change-independence.json` và `out/change-independence-commits.json`. Đo trên HEAD `f3cbbb1`, 380 commit không phải merge, từ 03/08/2026 đến 10/11/2026.

Cách đếm:
- 7 đơn vị triển khai: gateway, 5 service và web.
- Sửa `packages/*` được tính là chạm mọi service dùng package đó (theo `package.json`).
- Sửa `package.json`, `package-lock.json`, `tsconfig.base.json` hoặc `railway.json` ở gốc được tính là chạm cả 6 đơn vị backend.
- Docs, e2e, scripts, infra và file `.md` không tính.

| Thước đo | Kết quả |
|---|---|
| Commit chạm ít nhất 1 đơn vị triển khai | 283 / 380 |
| ***I*** (chạm đúng 1 đơn vị) | **157/283 = 55.5%** [95% Wilson CI 49.7–61.2] |
| *I*<sub>be</sub> (trong 186 commit chạm backend, chạm đúng 1 service backend) | **102/186 = 54.8%** [47.7–61.8] |
| Tỉ lệ backend trung bình phải redeploy cho mỗi commit backend | Micro **0.427** · Mono (Analytical) **1.000** |
| Commit bị kéo rộng do code dùng chung (`packages/` hoặc file build gốc) | 63/283 = 22.3% |
| Phân bố số đơn vị bị chạm mỗi commit | 1: 157 · 2: 55 · 3: 14 · 4: 1 · 5: 8 · 6: 28 · 7: 20 |

Cách đọc cho bài:
- Khoảng một nửa số thay đổi chỉ cần triển khai lại một đơn vị.
- Trung bình mỗi thay đổi backend chạm khoảng 43% backend. Với monolithic, theo định nghĩa, con số này luôn là 100%.
- Có 48 commit (6–7 đơn vị) chạm gần như toàn hệ, chủ yếu do sửa `package-lock.json` hoặc package dùng chung. Đây là cái giá của monorepo dùng chung.

Giới hạn phải ghi trong bài:
- *I* đo theo **đường dẫn code**, chưa phải số lần redeploy thật trên Railway.
- Nếu Railway không cấu hình watch paths, và `buildCommand` hiện build toàn monorepo, thì thực tế mọi push đều redeploy cả 6 service. Khi đó lợi ích này chỉ là **tiềm năng**. Cần kết quả kiểm Railway ở mục 11.3 để chốt câu chữ.
- Lịch sử commit do 1 người viết nên không đại diện cho một đội nhiều người.

### 11.2 Thí nghiệm S1: cô lập dữ liệu theo schema

Script `schema-isolation.mjs` → `out/schema-isolation.json`. Môi trường: Docker `postgres:16-alpine` (PostgreSQL 16.15) ở local; role tạo từ `infra/postgres-init/01-schemas-roles.sql`. Mỗi role đăng nhập bằng mật khẩu qua TCP, giống service thật, rồi thử `SELECT` cả 82 bảng nghiệp vụ (không tính `_prisma_migrations`).

| Role bị lộ | Bảng của schema mình | Đọc được bảng schema khác | *B* |
|---|---|---|---|
| `account_svc` | 9 | 0 | 9/82 = 11.0% |
| `venue_booking_svc` | 15 | 0 | 15/82 = 18.3% |
| `finance_svc` | 15 | 0 | 15/82 = 18.3% |
| `matchmaking_svc` | 32 | 0 | 32/82 = 39.0% |
| `community_svc` | 11 | 0 | 11/82 = 13.4% |
| Trung bình 5 role | | | **20.0%** |
| Monolithic một user DB (Analytical) | | | 82/82 = 100% |

- Toàn bộ **328/328** lượt truy vấn chéo schema (73 + 67 + 67 + 50 + 71) đều bị từ chối với cùng mã SQLSTATE **42501** (insufficient_privilege). Mỗi role đọc được 100% bảng của chính nó, nên phép thử không bị sai do role thiếu quyền chung.
- Cách đọc cho bài: lộ thông tin đăng nhập DB của một service chỉ làm lộ trung bình 20% bảng. Lộ của matchmaking, service lớn nhất, là nặng nhất với 39%. Trong monolithic một user thì lộ 100%.
- Giới hạn phải ghi:
  - Kết quả **chỉ đúng ở local**. Railway dùng user nào vẫn chưa kiểm (mục 11.3).
  - Phép thử chỉ đo quyền đọc (SELECT).
  - Cô lập này **không** bảo vệ xác thực, vì 5 service dùng chung `JWT_SECRET` (mục 3.2 b).

### 11.3 Kiểm tra Railway và Vercel (cập nhật 13/11/2026)

| # | Trạng thái | Kết luận dùng cho bài |
|---|---|---|
| R1 | **Đã kiểm (PO):** các biến `VITE_*_URL` trỏ tới gateway | REST đi qua một cửa vào duy nhất. Phép đo overhead của gateway phản ánh đúng đường đi thật. Vấn đề 3 ở mục 0 **đã được giải quyết** cho REST. Riêng `VITE_MATCHMAKING_WS_URL` thì cần xem lại: gateway không proxy WebSocket (không có `ws: true`, không có route `/socket.io`), nên kênh realtime gần như chắc chắn đi thẳng tới matchmaking. |
| R2 | **Suy luận từ code, chưa kiểm** | Gateway: public (chắc chắn, vì R1). Matchmaking: gần như chắc chắn public, vì `QuickMatchPanel.tsx:62` gọi `io(VITE_MATCHMAKING_WS_URL …)`. Finance: chỉ public nếu webhook SePay trỏ thẳng tới finance thay vì `…/api/finance/webhooks/sepay` qua gateway. Account, venue-booking, community: không cần public. Trong bài ghi là **2–3 endpoint public trên 6 service**, kèm chú thích "inferred from client and proxy configuration". |
| R3 | **Không xác định được, PO giao Claude quyết định cách viết** | Repo không có script nào tạo role trên Railway. Postgres mặc định của Railway cho một user `postgres`, nên nhiều khả năng production dùng **user chung + `?schema=`**. Cách viết an toàn, đúng trong cả hai trường hợp: "Schema isolation was measured on the local deployment, where each service has its own database role. Whether the production database applies the same roles was not verified." Thêm câu này vào Limitations. |
| R4 | **Watch paths: chưa kiểm.** Build command lấy từ repo | Xem phân tích ngay dưới bảng. |

**R4: build command.** `railway.json` ở gốc repo là config-as-code, áp dụng cho mọi service build từ gốc. Nó đặt `buildCommand: npm run build --workspaces --if-present`, nghĩa là mỗi service khi deploy đều build **cả 4 package, 6 service và web**. Có bằng chứng thực tế cho điều này: CLAUDE.md ghi một lỗi type ở `apps/web` từng làm fail deploy backend. Nếu dashboard ghi đè build command thì cấu hình dashboard thắng, nhưng hiện tượng fail đó cho thấy lệnh trong repo đang có hiệu lực.

**R4: watch paths, hai trường hợp.**
- **Có đặt watch paths cho từng service** (ví dụ `services/finance-service/**` và `packages/**`): commit chỉ sửa finance thì chỉ finance redeploy. Chỉ số *I* = 55.5% ở 11.1 khi đó là **độc lập triển khai thật**. Dù vậy mỗi lần redeploy vẫn build toàn monorepo, nên được độc lập về **lúc nào** deploy, nhưng không được độc lập về **thời gian build** và **rủi ro build**. Lỗi ở web vẫn chặn được backend.
- **Không đặt watch paths:** mọi push đều redeploy cả 6 service. *I* chỉ là **độc lập tiềm năng** của cấu trúc code. Thực tế triển khai không khác monolithic về số lần redeploy, chỉ khác ở chỗ một service hỏng lúc chạy không kéo các service khác.

Cách viết trong bài, đúng trong cả hai trường hợp:
> "The code structure allows 55.5% of changes to be redeployed as a single unit. Because every service runs the same monorepo-wide build command, a build failure in one workspace still blocks all deployments; per-service build commands would be needed to realize this independence."

Nếu nhóm xác nhận được watch paths thì thêm một câu nói thẳng trường hợp nào đang đúng.

Bảng hướng dẫn kiểm (giữ lại để kiểm R2–R4 khi có thời gian):

| # | Vào đâu | Xem gì | Ảnh hưởng tới bài |
|---|---|---|---|
| R1 | Vercel → project web → Settings → Environment Variables (môi trường Production) | Có các biến `VITE_ACCOUNT_URL`, `VITE_VENUE_BOOKING_URL`, `VITE_FINANCE_URL`, `VITE_MATCHMAKING_URL`, `VITE_COMMUNITY_URL`, `VITE_MATCHMAKING_WS_URL` không, và trỏ tới gateway hay tới từng service | Câu "một cửa vào duy nhất"; ý nghĩa của phép đo overhead gateway |
| R2 | Railway → từng service → Settings → Networking | Service nào có **Public Networking** (domain `*.up.railway.app` hoặc custom domain) | Số endpoint public, tức attack surface (S6) |
| R3 | Railway → từng service → Variables | `*_DATABASE_URL` dùng user nào: role riêng (`account_svc`…) hay user chung (`postgres`) | *B* ở 11.2 có đúng trên production không |
| R4 | Railway → từng service → Settings → Build | **Watch Paths** có đặt không, và Build Command là gì | *I* ở 11.1 là redeploy thật hay chỉ là tiềm năng |

Chỉ cần ghi tên biến và có hay không, **không dán mật khẩu hay URL có mật khẩu**.

---

## 12. Bộ script đo tải (viết ngày 13/11/2026, đã chạy thử, chưa chạy chính thức)

Thư mục `ai-notes/nckh-microservice/load/`. Không thêm dependency: chỉ dùng `node:http`, `child_process` và PowerShell để lấy CPU/RAM.

| Script | Thí nghiệm | Mốc so sánh (0b.4) | Kết quả ghi vào |
|---|---|---|---|
| `lib.mjs` | Thư viện chung: bật/tắt service từ `dist/` ở chế độ production; tải vòng kín (closed loop) có warm-up; p50/p95/p99, throughput, lỗi, KB/s; CPU/RAM theo tiến trình | — | — |
| `exp-gateway.mjs` | G: P0 `/health` và P1 `/matches`, qua gateway và gọi thẳng. Mặc định 10/50/100 người dùng ảo × 5 lượt × 30 s, thứ tự xáo có seed. Có `--upstream=127.0.0.1` để tách phần trễ do phân giải tên. | Gọi thẳng service | `out/load/gateway.jsonl` |
| `exp-batch.mjs` | B: lấy N match-context, gọi lẻ (N request song song) so với gọi gộp (1 request). N = 1, 10, 50, 100, 200 × 200 lần. | Gọi lẻ | `out/load/batch.jsonl` |
| `exp-replicas.mjs` | R: matchmaking 1/2/4 bản sao, tải chia vòng tròn phía client. 50/100/200 người dùng ảo × 3 lượt. | 1 bản sao | `out/load/replicas.jsonl` |
| `exp-fault.mjs` | F: tắt hẳn từng service, gửi request mẫu cho 5 nhóm API qua gateway, rồi bật lại và đo thời gian phục hồi | Cả 5 service chạy | `out/load/fault.jsonl` |
| `analyze.mjs` | Tính lại mọi con số: mean ± SD, khoảng tin cậy 95% (phân phối t), Δ<sub>gw</sub> ghép cặp theo lượt, Mann–Whitney U, *S*(*n*), *E*(*n*), kiểm tra định luật Little, RAM đo được so với RAM nếu nhân bản cả khối (Analytical) | — | `out/load/summary.json` |

### 12.1 Điều kiện trước khi chạy chính thức

1. `npm run infra:up`.
2. **`npm run build`**. Bản `dist/` hiện cũ hơn `src/` (đã thấy file `.ts` mới hơn `dist/index.js`). Lượt chạy thử dùng `dist/` cũ.
3. **Seed thêm kèo đang mở.** Lượt chạy thử P1 `/matches` trả về **0 kèo** (body 14 B). Như vậy P1 không chạm lời gọi batch sang venue-booking và không đại diện cho tải thật. Có sẵn `ai-notes/seed-open-matches.mjs` (đi qua API thật: giữ chỗ → tạo kèo → trả cọc), nhưng script này **ghi vào DB local**, nên cần nhóm đồng ý. Nên seed đủ để danh sách có khoảng 20–50 kèo.
4. Không chạy `npm run dev` song song, vì script tự bật service trên cổng 3000–3005 và 3104–3304.
5. Ước tính thời gian với tham số mặc định: G khoảng 40 phút cho mỗi biến thể upstream, B khoảng 5 phút, R khoảng 20 phút, F khoảng 2 phút.

### 12.2 Phát hiện trong lúc chạy thử (định tính, KHÔNG phải kết quả)

Các lượt chạy thử chỉ có 1 lượt, 4 giây, dùng `dist/` cũ. Dữ liệu chạy thử **đã xóa**, không dùng cho bài. Nhưng 6 điểm dưới đây là hành vi của hệ thống, cần xác nhận lại trong lượt chạy chính thức:

1. **Gateway không dùng keep-alive tới service.** `createProxyMiddleware` không truyền `agent`, nên mỗi request mở một kết nối TCP mới. Khi gateway gọi upstream bằng `localhost`, độ trễ cao hơn rõ so với `127.0.0.1` (có thể do Node thử `::1` trước). Khi viết bài, phải tách hai phần: chi phí kiến trúc (thêm một bước nhảy) và chi phí cấu hình (không keep-alive, phân giải tên). Phần thứ hai sửa được.
2. **Lỗi lan dây chuyền venue-booking → matchmaking.** Tắt venue-booking thì `/api/matchmaking/matches` trả **500**, không phải danh sách rỗng hay 503. Tắt account, finance, matchmaking hoặc community thì chỉ nhóm API của chính service đó hỏng (4/5 nhóm vẫn chạy). Tắt venue-booking thì còn 3/5. Đây là kết quả đúng kiểu "What the data support" và nên báo thẳng.
3. **Thời gian phục hồi** sau khi bật lại một service vào khoảng 1–2 giây (thô, chỉ 1 lượt).
4. **4/245 booking seed** làm endpoint match-context trả 400, vì trường không phải uuid không qua schema phản hồi. Một id hỏng làm hỏng **cả lô gộp**. Script đã loại 4 id này và ghi lại số bị loại.
5. **`GET /internal/bookings/:id/match-context` không chỉ đọc.** Nó tự hủy booking `held` đã quá hạn (hủy lười). Lúc đo, DB local không có booking `held` nào, nên phép đo không làm đổi dữ liệu.
6. **Phát hiện bảo mật, theo code, chưa thử qua gateway:**
   - Hai route `/internal/bookings/:id/match-context` và `/internal/bookings/match-contexts` **không có `requireInternalService`**, trong khi gateway chuyển tiếp mọi `/api/venue/*`.
   - Vì vậy, nhiều khả năng ai cũng gọi được `…/api/venue/internal/bookings/<id>/match-context` mà không cần đăng nhập, và nhận về `ownerUserId`, tên sân, địa chỉ, giờ đặt.
   - Nên thêm vào kịch bản S2 (mục 3.2 c) và kiểm thật. Nếu đúng thì đây là điểm yếu cụ thể của mô hình "gateway chỉ định tuyến".
   - Đây là phát hiện về code production. **Chưa sửa.**

---

## 13. Kết quả đo chính thức (13/11/2026, nhãn Measured)

Môi trường: Intel Core i7-6820HQ (4 nhân, 8 luồng), RAM 7.9 GB, Windows 10 (10.0.19045), Node 22.18.0, PostgreSQL 16.15, Redis 7, RabbitMQ 3.13, tất cả chạy trên Docker local. Code ở commit `f3cbbb1`, build bằng `npm run build`, service chạy từ `dist/` với `NODE_ENV=production`. Công cụ tải chạy **chung máy** với hệ thống. Dữ liệu thô ở `ai-notes/nckh-microservice/out/load/`; mọi con số dưới đây tính lại được bằng `analyze.mjs`.

### 13.0 Dữ liệu seed cho thí nghiệm tải

`seed-load-matches.mjs` đi đúng luồng API thật: giữ chỗ → tạo kèo → trả cọc bằng ví. Kết quả: **22 kèo `open`** (22 sân khác nhau, ngày 15/11/2026, booking còn giữ chỗ tới khoảng 22:35 UTC ngày 13/11).

Có **17 kèo bị kẹt ở `awaiting_deposit`**:
- Nguyên nhân: các sân test có giá 0 đồng. Matchmaking chấp nhận giá 0 và phát sự kiện `MatchCreated`, nhưng finance từ chối vì `bookingPrice` không qua regex. Finance ghi log `lỗi xử lý event (requeue=false): ZodError` và **bỏ luôn sự kiện**.
- Hệ quả: phần góp của chủ kèo không bao giờ được tạo, và kèo đứng yên tới khi hết hạn giữ chỗ.
- Đây là ví dụ cụ thể của **rủi ro hợp đồng sự kiện giữa hai service**: hai bên kiểm dữ liệu theo hai quy tắc khác nhau, và sự kiện lỗi bị bỏ mà không có hàng đợi lỗi (dead-letter). Trong monolithic, cùng một phép kiểm sẽ chạy trong một transaction và lỗi trả thẳng về người tạo kèo.
- Nên đưa vào Discussion. Nguyên nhân gốc là dữ liệu test, nhưng cơ chế bỏ sự kiện là của hệ thống.

Phụ chú dữ liệu local: lần seed đầu thất bại vì schema tạo kèo đã đổi. Lần đó để lại các lượt giữ chỗ tự hết hạn sau 10 phút, và nạp ví cho 39 tài khoản test lên 1.000.000 đ (bút toán `topup`, `refType = 'seed-nckh-load'`).

### 13.1 Thí nghiệm F: cô lập lỗi (20 request mẫu cho mỗi nhóm API, qua gateway)

| Service bị tắt | Nhóm API còn chạy | Nhóm hỏng | Mã lỗi | Phục hồi: `/health` · request đầu tiên thành công |
|---|---|---|---|---|
| (không tắt) | 5/5 | — | — | — |
| account | **3/5** | account, matchmaking | 502 · **500** | 986 ms · 1,038 ms |
| venue-booking | **3/5** | venue, matchmaking | 502 · **500** | 793 ms · 1,000 ms |
| finance | 4/5 | finance | 502 | 791 ms · 933 ms |
| matchmaking | 4/5 | matchmaking | 502 | 1,446 ms · 1,752 ms |
| community | 4/5 | community | 502 | 1,545 ms · 1,769 ms |

Cách đọc cho bài:
- Tắt một service thì trung bình **3.6/5 nhóm API vẫn chạy**. Monolithic, theo định nghĩa (Analytical), là 0/5 khi tiến trình duy nhất sập.
- Danh sách kèo phụ thuộc **đồng bộ** vào account (tên hiển thị) và venue-booking (thông tin booking). Khi một trong hai sập, matchmaking trả **500** thay vì trả kết quả thiếu hoặc 503. Đây là lỗi lan dây chuyền (cascading failure). Hướng sửa: timeout cộng fallback, hoặc circuit breaker.
- Community vẫn chạy khi account sập, nghĩa là community xử lý được sự phụ thuộc này.
- Phục hồi dưới 2 s cho mọi service. Đây là thời gian khởi động tiến trình Node ở local. Không bao gồm thời gian build hay deploy trên Railway.
- Mỗi service chỉ tắt 1 lần, nên thời gian phục hồi chỉ mang tính thứ tự độ lớn.

### 13.2 Thí nghiệm B: gọi lẻ so với gọi gộp (venue-booking, 200 lần đo mỗi ô, 266 booking hợp lệ)

| N context | Gọi lẻ p50 (ms) | Gọi gộp p50 (ms) | Gộp nhanh hơn | Request: lẻ → gộp | Mann–Whitney p |
|---|---|---|---|---|---|
| 1 | 8.8 | 9.6 | ×0.92 (gộp **chậm hơn**) | 1 → 1 | 0.00036 |
| 10 | 21.0 | 11.2 | ×1.87 | 10 → 1 | < 10⁻⁶ |
| 50 | 90.6 | 19.1 | ×4.75 | 50 → 1 | < 10⁻⁶ |
| 100 | 187.1 | 26.3 | ×7.12 | 100 → 1 | < 10⁻⁶ |
| 200 | 326.5 | 41.1 | ×7.94 | 200 → 1 | < 10⁻⁶ |

Cách đọc cho bài:
- Chi phí giao tiếp giữa service tăng gần tuyến tính theo số lời gọi: khoảng 1.6 ms mỗi context khi gọi lẻ, so với khoảng 0.16 ms khi gọi gộp.
- Gộp lời gọi giảm độ trễ 1.9 đến 7.9 lần khi N ≥ 10. Với N = 1, gộp chậm hơn một chút do chi phí POST và parse JSON.
- Số byte gần như bằng nhau, nên khoản tiết kiệm đến từ **số lượt request**, không phải từ băng thông.
- Đây là cái giá riêng của microservice. Trong monolithic, cùng dữ liệu chỉ là một truy vấn trong cùng tiến trình.

### 13.3 Thí nghiệm R: nhân bản riêng matchmaking (GET /matches, 22 kèo, 3 lượt × 30 s mỗi ô)

| Người dùng ảo | Số bản sao | Throughput thành công (req/s) | *S*(*n*) | *E*(*n*) | p95 (ms) | Tỉ lệ lỗi | RAM toàn hệ đo được (MB) | RAM nếu nhân cả khối (Analytical) |
|---|---|---|---|---|---|---|---|---|
| 50 | 1 | 27.0 | 1.00 | 1.00 | 2,246 | 0–0.6% | 1,173 | 1,106 |
| 50 | 2 | 30.1 | 1.12 | 0.56 | 1,996 | 11–14% | 1,384 | 2,212 |
| 50 | 4 | 6.2 | 0.23 | 0.06 | 6,085 | **87–90%** | 1,482 | 4,424 |
| 100 | 1 | 26.3 | 1.00 | 1.00 | 4,623 | 0.8–5.3% | 1,039 | 1,106 |
| 100 | 2 | 21.1 | 0.80 | 0.40 | 4,346 | 1.7–50% | 1,203 | 2,212 |
| 100 | 4 | 8.1 | 0.31 | 0.08 | 5,283 | **82–86%** | 1,659 | 4,424 |
| 200 | 1 | 7.6 | 1.00 | 1.00 | 13,765 | 28–53% | 1,106 | 1,106 |
| 200 | 2 | 18.9 | 2.50* | 1.25* | 11,050 | 35–36% | 1,302 | 2,212 |
| 200 | 4 | 10.1 | 1.34 | 0.34 | 6,886 | **78–82%** | 1,640 | 4,424 |

\* Ở mức 200 người dùng ảo, *S* > *n* chỉ vì bản 1 bản sao đã sụp (lỗi 28–53%). Đây không phải mở rộng siêu tuyến tính.

**Kết quả âm, và là kết quả quan trọng nhất của bài:** nhân bản riêng matchmaking **không tăng** throughput. Từ 4 bản sao trở lên, tỉ lệ lỗi tăng lên khoảng 80–90%. Nguyên nhân đã kiểm trong log và code:

- `GET /matches` gọi venue-booking **một lần (gộp)**, nhưng gọi account **một lần cho mỗi kèo**. Xem `services/matchmaking-service/src/domain/matches.ts:328`: `Promise.all(rows.map(... accountClient.getPublicMatchProfile(row.organizerUserId)))`. Với 22 kèo, mỗi request `/matches` sinh ra 1 + 22 lời gọi HTTP nội bộ. Đây là mẫu N+1 qua mạng.
- Account chỉ có 1 bản sao và là điểm nghẽn. Nhân matchmaking lên chỉ dồn thêm lời gọi vào account. Log matchmaking ghi khoảng 5,700 `fetch failed` (`ECONNREFUSED`, `ETIMEDOUT`, một ít `EADDRINUSE`) khi gọi account, và matchmaking trả **500**.
- Lỗi `AggregateError` cho thấy client thử cả `::1` lẫn `127.0.0.1` vì URL là `localhost`. Tức là chi phí phân giải tên cũng có mặt ở đây, giống thí nghiệm G.
- Matchmaking với 1 bản sao đã dùng khoảng 14% CPU toàn máy, tức khoảng 1.1 luồng logic: gần chạm trần một luồng Node.

Cách đọc cho bài:
- Lợi thế lý thuyết của microservice là "chỉ nhân bản service nóng". Ở COURTIN, lợi thế này **bị chặn bởi phụ thuộc đồng bộ**. Một service chỉ mở rộng được khi các service nó gọi đồng bộ cũng mở rộng được.
- Kết quả này nối thẳng với thí nghiệm B: chuyển lời gọi account sang dạng gộp (đã có sẵn `getPublicDisplayNames(userIds)` trong `AccountClient`) sẽ bớt 21/22 lời gọi mỗi request. Nhóm có thể đo lại sau khi sửa, nhưng phải ghi rõ đó là thí nghiệm sau khi sửa.
- RAM: nhân bản có chọn lọc 4 bản sao tốn 1.5–1.7 GB, so với khoảng 4.4 GB nếu nhân cả khối (Analytical). Nhưng **không được** viết đây là lợi ích, vì throughput không tăng. Chỉ nói được rằng nhân bản có chọn lọc rẻ về bộ nhớ.

Giới hạn phải ghi:
- Công cụ tải và cả 5 service chạy chung một máy laptop 4 nhân / 8 luồng.
- Job nền của matchmaking chạy ở mọi bản sao.
- Mỗi ô chỉ 3 lượt.

### 13.4 Thí nghiệm G

**Bản 1, tải vòng kín, đã bỏ:**
- Gateway mở một kết nối TCP mới cho mỗi request và không dùng keep-alive tới service. Ở 10–100 người dùng ảo, gateway đạt khoảng 180–580 req/s và **20–97% request lỗi** (status 0, client không kết nối được). Gọi thẳng matchmaking đạt khoảng 3,900 req/s và 0% lỗi.
- Máy tích tụ tới 15,718 socket TIME_WAIT, gần chạm giới hạn cổng tạm của Windows (khoảng 16k).
- Dữ liệu giữ ở `out/load/gateway-v1-closedloop-portexhaustion.jsonl` làm bằng chứng cho hiện tượng cạn cổng. Không dùng để tính overhead.

**G1: overhead của gateway ở tốc độ cố định** (tải vòng hở, 3 lượt × 30 s mỗi ô, 0% lỗi ở mọi ô, TIME_WAIT trước mỗi ô qua gateway < 5,000)

| Upstream của gateway | Kịch bản | Tốc độ | p50 qua gateway (ms) | p50 gọi thẳng (ms) | Δ<sub>gw</sub> p50, ghép cặp [95% CI] | p95 qua gateway / gọi thẳng (ms) |
|---|---|---|---|---|---|---|
| `localhost` (cấu hình hiện tại) | P0 `/health` | 100 req/s | 3.26 | 1.17 | **2.09** [1.77, 2.41] | 5.67 / 2.13 |
| `127.0.0.1` | P0 `/health` | 100 req/s | 2.94 | 1.18 | **1.76** [1.42, 2.11] | 4.87 / 2.13 |
| `localhost` | P1 `/matches` (22 kèo) | 20 req/s | 48.9 | 42.1 | 6.8 [−14.4, 28.1] | 212 / 68 |
| `127.0.0.1` | P1 `/matches` | 20 req/s | 43.9 | 41.9 | **2.0** [0.87, 3.14] | 67 / 59 |

Mann–Whitney trên mẫu độ trễ: p < 10⁻⁶ ở cả 4 hàng. Cách đọc cho bài:
- Khi tải thấp hơn ngưỡng cạn cổng, mỗi request qua gateway chậm thêm khoảng **1.8–2.1 ms ở p50**. Đây là cái giá cố định của bước nhảy qua gateway, gồm proxy và một kết nối TCP mới.
- Với request nặng như `/matches` (khoảng 42 ms), khoản thêm này chỉ chiếm khoảng 5%.
- Hàng P1 `localhost` có khoảng tin cậy rất rộng và p95 212 ms vì một lượt bị nhiễu. Không kết luận gì từ riêng hàng này.
- So `localhost` với `127.0.0.1` ở P0, phần trễ do phân giải tên khoảng 0.3 ms. Có, nhưng nhỏ.

**G2 bản 2 (tăng tốc độ liên tục, mỗi bậc 20 s): chỉ dùng lượt 1.**
- Lượt 1 cho mỗi upstream: 100–600 req/s đều 0% lỗi. TIME_WAIT tích lũy qua các bậc (`localhost`: 860 → 3,420 → 8,120 → 13,538). Đến bậc 800 req/s thì gãy: 68% lỗi với `localhost`, 85% với `127.0.0.1`.
- Lượt 2 bị nhiễm vì lỗi của script đo: `netstat` có output lớn hơn 1 MB, nên hàm đếm TIME_WAIT trả `null` và bước hạ nhiệt bị bỏ qua. Lỗi đã sửa. Dữ liệu cũ giữ ở `gateway-breakpoint-v2a-netstat-bug.jsonl`, không dùng.
- Vì TIME_WAIT tích lũy qua các bậc, điểm gãy ở thiết kế này là **tổng số kết nối trong khoảng 2 phút**, không phải tốc độ tức thời. Do đó phải đo lại bằng bản 3.

**G2 bản 3: điểm gãy khi duy trì tải** (P0 qua gateway; mỗi bậc độc lập, hạ nhiệt tới TIME_WAIT < 1,000 trước khi chạy, duy trì 150 s, 2 lượt, upstream `localhost`). File `out/load/gateway-breakpoint.jsonl` (version 3).

| Tốc độ duy trì | Thành công (req/s) | Lỗi | p95 (ms) | TIME_WAIT đỉnh | CPU gateway |
|---|---|---|---|---|---|
| 100 req/s | 100 / 100 | 0% / 0% | 6.9 / 6.7 | 13,222 / 13,896 | 2.4% |
| 150 req/s | 150 / 150 | 0% / 0% | 19.5 / 26.2 | 16,955 / 17,871 | 3.0–3.6% |
| 200 req/s | 200 / 200 | 0% / 0% | 47.6 / 47.8 | 19,626 / 19,794 | 3.8–4.6% |
| 300 req/s | 237.1 / 236.7 | **21.0% / 21.1%** | 86.6 / 82.9 | 20,431 / 20,653 | 4.6–4.8% |

(Hai số trong mỗi ô là lượt 1 / lượt 2. Hai lượt khớp nhau rất sát.)

**Cơ chế, đã kiểm bằng 3 cách:**
1. **Mã nguồn thư viện.** `createProxyMiddleware` trong `services/api-gateway/src/index.ts` không truyền `agent`. Khi đó `http-proxy` (`node_modules/http-proxy/lib/http-proxy/common.js:60–73`) đặt `agent = false` và gắn `connection: close` vào request gửi xuống service.
2. **Header phản hồi** (`probe-connection-header.mjs`, `out/load/connection-header.jsonl`). 20 request liên tiếp qua gateway, client bật keep-alive, cần **20 kết nối TCP** và đều nhận `Connection: close`. Gọi thẳng service: **1 kết nối** cho cả 20 request, header `keep-alive`. Tức là gateway làm mất keep-alive ở **cả hai đoạn**, client → gateway và gateway → service.
3. **Nơi tích tụ TIME_WAIT** (`probe-timewait-owner.mjs`, `out/load/timewait-owner.jsonl`). Ở 200 req/s, 6,220/7,464 socket TIME_WAIT nằm ở cổng 3000 của gateway, 1,239 ở phía client.
4. **Thời gian TIME_WAIT đo được:** sau khi dừng tải, TIME_WAIT về 0 sau khoảng 113–123 s. Ở 100 req/s, số TIME_WAIT ổn định quanh 13,000, khớp với 100 × khoảng 125 s. Như vậy *T*<sub>TW</sub> ≈ 120 s trên máy này.

Cách đọc cho bài:
- Với cấu hình hiện tại, gateway chịu được **200 req/s duy trì** với 0% lỗi, nhưng p95 tăng từ 7 lên 48 ms.
- Ở **300 req/s duy trì**, khoảng 21% request lỗi ở phía client (status 0). Trong khi đó CPU gateway chỉ khoảng 5%. Tức là **giới hạn nằm ở việc mở kết nối TCP mới cho mỗi request, không nằm ở CPU**.
- Có thể đưa vào bài dưới dạng công thức (9), kèm ý nghĩa: số kết nối nằm ở TIME_WAIT ổn định ≈ *X* · *T*<sub>TW</sub>, với *X* là tốc độ request. Với 16,384 cổng tạm của Windows (`netsh int ipv4 show dynamicport tcp`) và *T*<sub>TW</sub> ≈ 120 s, mốc ước lượng là khoảng 137 kết nối mới mỗi giây. **Số đo thực tế cao hơn mốc này** (200 req/s vẫn không lỗi), vì TIME_WAIT nằm chủ yếu ở phía cổng 3000 của gateway, không nằm trong dải cổng tạm. Vì vậy chỉ dùng công thức này để **giải thích xu hướng**, không dùng làm dự báo chính xác. Mã lỗi cụ thể ở phía client chưa được ghi lại; đây là hạn chế của script.
- Đây là chi phí của **cấu hình gateway**, không phải của bản thân kiến trúc microservice. Cách sửa là truyền `agent: new http.Agent({ keepAlive: true })` cho proxy. Việc này chưa làm, và nếu làm thì phải đo lại.
- Phạm vi: Railway chạy Linux, nơi TIME_WAIT là 60 s (Analytical, chưa đo trên Railway).

---

## 10. Nguồn tra cứu trên mạng (13/11/2026)

- Blinowski et al., IEEE Access 2022: https://mostwiedzy.pl/en/publication/monolithic-vs-microservice-architecture-a-performance-and-scalability-evaluation,157735-1 · https://api.openalex.org/works/doi:10.1109%2FACCESS.2022.3152803
- So sánh e-commerce 2026: https://arxiv.org/pdf/2608.15668
- A comparative review of microservices and monolithic architectures: https://arxiv.org/pdf/1905.07997
- Evaluation of the impacts of decomposing a monolith: https://arxiv.org/pdf/2203.13878
- Papadopoulos et al. (8 nguyên tắc): https://www.idt.mdu.se/~aps01/papadopoulos-ICSE/
- Bảo mật microservice: https://peerj.com/articles/cs-779 · https://deepai.org/publication/securing-microservices-and-microservice-architectures-a-systematic-mapping-study
- Chỉ số DORA: https://www.harness.io/blog/continuous-delivery/dora-metrics
