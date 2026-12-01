# CƠ SỞ LÝ THUYẾT

Chương này trình bày các kiến thức nền tảng mà nhóm sử dụng để phân tích, thiết kế và xây dựng hệ thống. Nội dung đi từ kiến trúc tổng thể (microservices, API Gateway), cách các service giao tiếp và giữ dữ liệu nhất quán, đến các vấn đề đặc thù của bài toán như ghi nhận tiền, chống đặt trùng, xếp hạng người chơi và ứng dụng mô hình ngôn ngữ lớn. Hai mục cuối trình bày các phương pháp mô hình hóa và các phương pháp kiểm thử, đánh giá được dùng ở những chương sau.

## Kiến trúc microservices

### Từ kiến trúc nguyên khối đến microservices

Kiến trúc nguyên khối (monolith) gom toàn bộ chức năng của ứng dụng vào một khối mã duy nhất, được build và triển khai cùng lúc, dùng chung một cơ sở dữ liệu. Cách làm này đơn giản ở giai đoạn đầu, nhưng khi ứng dụng lớn dần, mọi thay đổi nhỏ đều phải triển khai lại cả hệ thống, các phần nghiệp vụ dễ phụ thuộc chéo vào nhau và khó mở rộng riêng từng phần.

Fowler và Lewis định nghĩa microservices là cách xây dựng một ứng dụng thành tập hợp các service nhỏ, mỗi service chạy trong một tiến trình riêng, giao tiếp bằng cơ chế nhẹ (thường là HTTP), được xây dựng quanh một năng lực nghiệp vụ và có thể triển khai độc lập [7]. Newman nhấn mạnh thêm rằng mỗi service nên được thiết kế quanh một ranh giới nghiệp vụ rõ ràng (bounded context) và che giấu chi tiết bên trong của mình [13]. Nhờ vậy, mỗi nhóm có thể thay đổi một service mà không ảnh hưởng tới service khác, miễn là hợp đồng giao tiếp không đổi.

Đổi lại, microservices mang theo những khó khăn của hệ phân tán: lời gọi giữa các service có thể thất bại, dữ liệu nằm rải rác nên không còn giao dịch (transaction) chung, và việc theo dõi một yêu cầu đi qua nhiều service phức tạp hơn. Richardson cho rằng chỉ nên chọn microservices khi ứng dụng đủ phức tạp, và khi đã chọn thì phải giải quyết bằng các mẫu thiết kế phù hợp [16]. Với đề tài này, nhóm chọn microservices vì bài toán có những miền nghiệp vụ tách biệt rõ: tài khoản, đặt sân, tài chính, ghép kèo và cộng đồng. Trong đó tài chính đòi hỏi quy tắc nghiêm ngặt hơn hẳn các phần còn lại.

### API Gateway

Khi hệ thống có nhiều service, nếu ứng dụng phía người dùng gọi thẳng vào từng service thì phía client phải biết địa chỉ của tất cả, và mọi thay đổi trong cách chia service đều ảnh hưởng tới client. Mẫu API Gateway giải quyết vấn đề này bằng cách đặt một điểm vào duy nhất đứng trước các service [16]. Gateway nhận yêu cầu, định tuyến theo đường dẫn tới service phù hợp, đồng thời có thể đảm nhận các việc chung như cấu hình CORS, giới hạn tần suất hay xác thực.

Trong hệ thống của nhóm, API Gateway chỉ làm hai việc là định tuyến theo tiền tố đường dẫn (`/api/account`, `/api/venue`, `/api/finance`, `/api/matchmaking`, `/api/community`) và cấu hình CORS. Việc xác thực được đặt ở từng service để mỗi service tự kiểm soát quyền truy cập dữ liệu của mình.

### Cơ sở dữ liệu riêng cho từng service

Mẫu "database per service" quy định mỗi service sở hữu dữ liệu của mình, service khác chỉ được truy cập dữ liệu đó thông qua API hoặc sự kiện của service sở hữu [16]. Mục đích là giữ cho các service thật sự độc lập: một service có thể đổi cấu trúc bảng mà không làm hỏng service khác.

Nhóm áp dụng mẫu này theo hình thức một máy chủ PostgreSQL nhưng tách thành năm schema riêng (account, venue_booking, finance, matchmaking, community), mỗi service dùng một tài khoản cơ sở dữ liệu chỉ có quyền trên schema của mình. Cách làm này giảm chi phí hạ tầng so với chạy năm máy chủ cơ sở dữ liệu, nhưng vẫn bảo đảm ranh giới dữ liệu. Hệ quả là không có khóa ngoại giữa các schema; các tham chiếu chéo (ví dụ một trận đấu tham chiếu tới booking) chỉ là tham chiếu logic và được đồng bộ bằng sự kiện.

## Giao tiếp và nhất quán dữ liệu giữa các service

### Giao tiếp đồng bộ qua REST

REST (Representational State Transfer) là kiểu kiến trúc do Fielding đề xuất, trong đó tài nguyên được định danh bằng URI và được thao tác qua các phương thức chuẩn của HTTP như GET, POST, PUT, PATCH, DELETE [6]. Giao tiếp REST đơn giản, dễ kiểm thử, phù hợp với các yêu cầu cần câu trả lời ngay. Trong hệ thống, REST được dùng cho mọi yêu cầu từ trình duyệt và cho một số lời gọi nội bộ giữa service khi cần dữ liệu tức thời. Ví dụ, finance-service hỏi venue-booking-service xem một booking còn trong thời hạn giữ chỗ hay không trước khi trừ tiền.

### Giao tiếp bất đồng bộ qua message broker

Với những việc không cần câu trả lời ngay, giao tiếp bất đồng bộ qua message broker giúp các service ít phụ thuộc vào nhau hơn: service phát sự kiện không cần biết ai nhận, và service nhận có thể xử lý muộn hơn nếu đang bận hoặc tạm ngừng. RabbitMQ là một message broker theo giao thức AMQP 0-9-1. Trong mô hình này, bên gửi đẩy thông điệp vào một exchange; exchange định tuyến thông điệp sang các queue dựa trên routing key và các ràng buộc (binding) [23]. Exchange kiểu "topic" cho phép nhiều queue cùng đăng ký một loại sự kiện.

Hệ thống dùng một exchange topic chung tên `domain-events`, với routing key là tên sự kiện (ví dụ `BookingConfirmed`, `PaymentCompleted`, `MatchResultFinalized`). Mỗi service có một queue bền (durable) và đăng ký đúng những loại sự kiện mình cần.

### Transactional outbox và consumer idempotent

Khi một service vừa cập nhật dữ liệu vừa phải phát sự kiện, nếu ghi cơ sở dữ liệu rồi mới gửi lên broker thì có thể gặp tình huống ghi thành công nhưng gửi thất bại, hoặc ngược lại. Kleppmann gọi đây là vấn đề "ghi kép" (dual write) và cho rằng nó dẫn tới dữ liệu không nhất quán rất khó phát hiện [10].

Mẫu transactional outbox giải quyết vấn đề này bằng cách ghi sự kiện vào một bảng `outbox` trong **cùng giao dịch** với thay đổi nghiệp vụ. Một tiến trình nền (relay) định kỳ đọc các dòng chưa gửi, đẩy lên broker rồi đánh dấu đã gửi [19]. Vì giao dịch cơ sở dữ liệu là nguyên tử, sự kiện chỉ tồn tại khi thay đổi nghiệp vụ đã được lưu. Mẫu này đảm bảo sự kiện được gửi "ít nhất một lần": nếu relay gặp sự cố giữa lúc gửi và lúc đánh dấu, sự kiện có thể bị gửi lại.

Vì vậy phía nhận phải là consumer idempotent, tức xử lý cùng một sự kiện nhiều lần vẫn cho kết quả như một lần. Cách phổ biến là gắn cho mỗi sự kiện một mã định danh ổn định và lưu các mã đã xử lý vào bảng riêng (trong hệ thống là bảng `ProcessedEvent`). Trước khi xử lý, consumer kiểm tra mã đã có chưa; việc xử lý nghiệp vụ và ghi mã được thực hiện trong cùng một giao dịch.

### Nhất quán cuối cùng

Khi dữ liệu nằm ở nhiều service, hệ thống không thể dùng một giao dịch duy nhất để cập nhật tất cả. Thay vào đó, các service chấp nhận nhất quán cuối cùng (eventual consistency): tại một thời điểm, dữ liệu ở các service có thể chưa khớp nhau, nhưng sau khi các sự kiện được xử lý xong thì sẽ khớp [10]. Ví dụ, khi booking được xác nhận ở venue-booking-service, phải sau vài giây finance-service mới ghi doanh thu cho chủ sân. Thiết kế giao diện và quy tắc nghiệp vụ cần tính tới khoảng trễ này, ví dụ hiển thị trạng thái "đang hoàn tiền" trước khi hiển thị "đã hoàn tiền".

## Ghi nhận tiền và thanh toán trực tuyến

### Sổ cái kế toán kép

Nguyên tắc kế toán kép quy định mỗi nghiệp vụ tài chính được ghi ít nhất hai lần, một bên ghi tăng và một bên ghi giảm, sao cho tổng luôn cân bằng. Khi áp dụng vào phần mềm, tiền không được biểu diễn chỉ bằng một con số "số dư" có thể sửa trực tiếp. Mỗi thay đổi số dư phải đi kèm một bút toán trong sổ cái (ledger), ghi rõ số tiền, loại nghiệp vụ, đối tượng liên quan, số dư trước và sau.

Sổ cái được thiết kế theo nguyên tắc chỉ ghi thêm (append-only): không sửa, không xóa bút toán cũ. Nếu có sai sót thì ghi một bút toán điều chỉnh. Cách làm này giúp truy vết được mọi đồng tiền, hỗ trợ đối soát và hạn chế rủi ro sửa số dư sai. Trong hệ thống, khi một booking được hoàn tiền, ba bút toán được ghi đồng thời: ví cá nhân của người chơi tăng, ví kinh doanh của chủ sân giảm 90% số tiền hoàn và ví nền tảng giảm 10% phí đã thu. Tổng ba bút toán bằng 0, bảo đảm tiền không tự sinh ra hay mất đi.

### VietQR, SePay và webhook có chữ ký

VietQR là chuẩn mã QR thanh toán liên ngân hàng tại Việt Nam, cho phép người dùng quét mã bằng ứng dụng ngân hàng để chuyển khoản tới một tài khoản với số tiền và nội dung điền sẵn. SePay là dịch vụ theo dõi biến động số dư tài khoản ngân hàng: khi tài khoản có tiền vào hoặc tiền ra, SePay gửi một yêu cầu HTTP (webhook) tới địa chỉ do hệ thống đăng ký, kèm số tiền, nội dung chuyển khoản và mã giao dịch [1]. Hệ thống dựa vào mã nội dung do chính mình sinh ra để khớp giao dịch với booking hoặc yêu cầu rút tiền.

Vì địa chỉ webhook là công khai, kẻ xấu có thể giả mạo yêu cầu để "tạo ra tiền". Do đó mỗi webhook phải được xác thực bằng HMAC. HMAC là mã xác thực thông điệp được tính từ nội dung thông điệp và một khóa bí mật chung, dùng hàm băm như SHA-256 [11]. Bên nhận tính lại HMAC trên nội dung nhận được và so với chữ ký gửi kèm; chỉ khi khớp mới xử lý. Ngoài ra, webhook có thể bị gửi lặp, nên việc xử lý cũng phải idempotent theo mã giao dịch của ngân hàng.

### Xác thực bằng JSON Web Token

JSON Web Token (JWT) là chuẩn mô tả một chuỗi gồm phần đầu, phần nội dung (claims) và chữ ký, dùng để truyền thông tin xác thực giữa các bên một cách gọn nhẹ [9]. Sau khi người dùng đăng nhập, account-service cấp một access token ngắn hạn chứa mã người dùng và danh sách vai trò, cùng một refresh token dài hạn được lưu ở Redis để có thể thu hồi. Các service khác chỉ cần kiểm tra chữ ký của access token bằng khóa chung là biết người gọi là ai, không phải gọi lại account-service ở mỗi yêu cầu.

## Kiểm soát truy cập đồng thời trong cơ sở dữ liệu

### Khóa hàng và khóa tư vấn

Trong hệ thống đặt sân và tài chính, nhiều yêu cầu có thể cùng tác động lên một dữ liệu tại cùng một thời điểm, ví dụ hai lần trừ tiền trên cùng một ví. Nếu cả hai cùng đọc số dư cũ rồi ghi đè thì một lần trừ sẽ bị mất. PostgreSQL cung cấp khóa mức hàng thông qua `SELECT ... FOR UPDATE`: giao dịch nào khóa trước được xử lý trước, giao dịch sau phải chờ [21]. Ngoài ra còn có khóa tư vấn (advisory lock), tức khóa do ứng dụng tự đặt tên, không gắn với một hàng cụ thể. Hệ thống dùng khóa tư vấn để tuần tự hóa các thao tác trên cùng một sân, một trận đấu hay một booking, kể cả khi các thao tác đó đến từ những luồng khác nhau như người dùng thao tác và webhook ngân hàng.

### Ràng buộc loại trừ chống đặt trùng

Kiểm tra trùng lịch ở tầng ứng dụng ("đọc xem có ai đặt chưa rồi mới ghi") không an toàn khi hai yêu cầu đến gần như cùng lúc, vì cả hai có thể cùng đọc thấy còn trống. PostgreSQL hỗ trợ ràng buộc loại trừ (exclusion constraint): khai báo rằng không được tồn tại hai dòng có cùng sân con và khoảng thời gian chồng lấn [21]. Khi hai giao dịch cùng chèn hai lượt giữ chỗ chồng giờ, cơ sở dữ liệu chỉ cho một giao dịch thành công, giao dịch còn lại nhận lỗi vi phạm ràng buộc. Đây là lớp bảo vệ cuối cùng mà ứng dụng không thể vượt qua dù có lỗi lập trình.

## Thuật toán xếp hạng người chơi

### Hệ thống Elo

Hệ thống Elo do Arpad Elo đề xuất cho cờ vua [4]. Mỗi người chơi có một điểm số; trước trận, hệ thống tính xác suất thắng kỳ vọng của mỗi bên dựa trên chênh lệch điểm. Sau trận, điểm được cập nhật theo công thức điểm mới bằng điểm cũ cộng K nhân với hiệu của kết quả thực tế và kết quả kỳ vọng, trong đó K là hệ số điều chỉnh. Thắng một đối thủ mạnh hơn được cộng nhiều điểm hơn thắng một đối thủ yếu. Elo đơn giản, dễ giải thích cho người dùng, nên nhóm dùng Elo cho điểm bảng xếp hạng theo mùa giải (hệ số K = 40, điểm không âm, đặt lại mỗi mùa).

### Hệ thống Glicko-2

Điểm yếu của Elo là không biểu diễn được mức độ chắc chắn của điểm số: một người mới chơi hai trận và một người đã chơi hai trăm trận có thể có cùng điểm nhưng độ tin cậy khác nhau rất xa. Glickman đề xuất Glicko và sau đó là Glicko-2, trong đó mỗi người chơi được mô tả bằng ba đại lượng: điểm rating (μ), độ lệch rating (RD, thể hiện độ bất định) và độ biến động (σ, thể hiện mức dao động phong độ) [8]. Sau mỗi trận, RD giảm dần khi có thêm dữ liệu; nếu người chơi lâu không thi đấu, RD tăng trở lại.

Nhóm dùng Glicko-2 cho "điểm kinh nghiệm" lâu dài của người chơi trong Player Passport, tách riêng cho đánh đơn và đánh đôi. Điểm khởi đầu được suy ra từ trình độ người chơi tự khai báo theo năm bậc (Mới chơi, Yếu, Trung bình, Trung bình khá, Bán chuyên). Độ lệch RD được dùng để hiển thị độ tin cậy của hồ sơ và làm điều kiện để lên bảng xếp hạng.

## Mô hình ngôn ngữ lớn và kỹ thuật RAG

### Mô hình ngôn ngữ lớn và khả năng đọc ảnh

Mô hình ngôn ngữ lớn (LLM) là các mô hình học sâu được huấn luyện trên lượng văn bản rất lớn, có khả năng hiểu và sinh văn bản tự nhiên. Các mô hình đa phương thức hiện nay như Gemini còn nhận được đầu vào là hình ảnh, nhờ đó có thể đọc chữ và số trong ảnh, tức đóng vai trò như một bộ nhận dạng ký tự quang học (OCR) có hiểu ngữ cảnh [17]. Ưu điểm của cách này so với OCR truyền thống là không cần huấn luyện riêng cho từng mẫu bảng tỉ số; mô hình có thể trả về kết quả dạng JSON theo khuôn yêu cầu.

Tuy nhiên, LLM có thể "ảo giác" (hallucination), tức trả lời sai nhưng rất tự tin, và kết quả không hoàn toàn lặp lại được giữa các lần gọi. Vì vậy trong hệ thống, LLM chỉ được giao nhiệm vụ chuyển ảnh thành số kèm độ chắc của từng ô. Việc kiểm tra luật tỉ số, suy ra bên thắng và chia tiền luôn do mã nguồn thực hiện.

### Retrieval-Augmented Generation

RAG (Retrieval-Augmented Generation) là kỹ thuật do Lewis và cộng sự đề xuất, kết hợp một bộ truy hồi tài liệu với mô hình sinh văn bản [12]. Trước khi sinh câu trả lời, hệ thống tìm các đoạn tài liệu liên quan trong một kho tri thức, rồi đưa các đoạn đó vào ngữ cảnh của mô hình. Nhờ vậy câu trả lời bám sát tài liệu thực tế hơn, có thể trích dẫn nguồn, và kho tri thức có thể cập nhật mà không cần huấn luyện lại mô hình.

Hệ thống áp dụng RAG cho tầng 2 của quy trình tranh chấp kết quả trận. Kho tri thức gồm các điều luật thi đấu của nền tảng, án lệ (các quyết định trước đó của Admin đã ẩn danh) và các mẫu tình huống. Mô hình được yêu cầu trả về kết quả, lý do, các trích dẫn và độ tin cậy; hệ thống kiểm tra mọi trích dẫn phải nằm trong tập đoạn đã truy hồi, rồi mới công bố phán quyết tạm nếu độ tin cậy đủ cao.

### Tìm kiếm lai và gộp thứ hạng

Việc truy hồi dùng hai cách bổ sung cho nhau. Tìm kiếm ngữ nghĩa biểu diễn mỗi đoạn văn bằng một vector (embedding) và tìm các đoạn gần nhất về nghĩa theo độ tương đồng cosine. Tìm kiếm toàn văn thì so khớp từ khóa, phù hợp với các thuật ngữ chính xác như số hiệu điều luật. Kết quả của hai cách được gộp bằng phương pháp Reciprocal Rank Fusion (RRF), trong đó mỗi đoạn được cộng điểm theo nghịch đảo thứ hạng của nó trong từng danh sách [3]. Phương pháp này đơn giản, không cần chuẩn hóa điểm giữa hai cách tìm kiếm và đã được chứng minh hiệu quả trong nhiều bài toán truy hồi.

## Nền tảng công nghệ

### Phía giao diện

Giao diện được xây dựng bằng React 19, thư viện xây dựng giao diện theo hướng thành phần (component) của Meta [24], kết hợp Vite để build và Tailwind CSS để định kiểu. Ứng dụng là một SPA, điều hướng phía trình duyệt bằng react-router. Bản đồ dùng thư viện Leaflet [18] với dữ liệu OpenStreetMap; việc đổi tọa độ thành địa chỉ và ngược lại dùng dịch vụ Nominatim [20].

### Phía máy chủ

Các service được viết bằng TypeScript chạy trên Node.js, dùng Express làm khung xử lý HTTP và Zod để kiểm tra dữ liệu đầu vào. Prisma được dùng làm ORM: lược đồ dữ liệu khai báo trong tệp `schema.prisma`, từ đó Prisma sinh mã truy vấn có kiểu và quản lý migration [22]. Toàn bộ mã nằm trong một monorepo quản lý bằng npm workspaces, gồm ứng dụng web, các service và bốn gói dùng chung (kiểu dữ liệu, event bus, lưu trữ đối tượng, AI).

### Hạ tầng và thời gian thực

PostgreSQL là hệ quản trị cơ sở dữ liệu chính. Redis lưu refresh token và danh sách tài khoản đang bị khóa, để mọi service kiểm tra được ngay mà không cần gọi account-service. RabbitMQ đảm nhận việc truyền sự kiện. Ảnh sân, ảnh bằng chứng và chứng từ được lưu trên Cloudflare R2, một dịch vụ lưu trữ đối tượng tương thích API S3; trình duyệt tải ảnh trực tiếp lên R2 bằng URL được ký sẵn để giảm tải cho máy chủ.

Với các chức năng thời gian thực, hệ thống dùng hai cơ chế. WebSocket là giao thức cho kết nối hai chiều lâu dài giữa trình duyệt và máy chủ [5]; hệ thống dùng Socket.IO trên WebSocket cho chức năng ghép kèo nhanh. Server-Sent Events (SSE) là cơ chế một chiều, máy chủ đẩy sự kiện xuống trình duyệt qua một kết nối HTTP; cơ chế này đủ dùng và đơn giản hơn cho thông báo và cập nhật số liệu tài chính.

## Phương pháp mô hình hóa

### Mô hình hóa quy trình nghiệp vụ

BPMN 2.0 là chuẩn ký hiệu của OMG cho việc mô hình hóa quy trình nghiệp vụ [14]. Một sơ đồ BPMN gồm các pool và lane biểu diễn người tham gia, các task biểu diễn công việc, các gateway biểu diễn điểm rẽ nhánh và các event biểu diễn sự kiện bắt đầu, trung gian hoặc kết thúc. Nhóm dùng BPMN để mô tả các quy trình tổng thể có nhiều bên tham gia như đặt sân, vòng đời kèo hay rút tiền.

### Mô hình hóa yêu cầu và thiết kế bằng UML

UML 2.5 cung cấp nhiều loại sơ đồ cho phân tích và thiết kế phần mềm [15]. Khóa luận sử dụng sơ đồ use case để mô tả chức năng theo tác nhân, sơ đồ hoạt động (activity) có làn theo tác nhân để mô tả luồng xử lý của từng use case, và sơ đồ tuần tự (sequence) để mô tả cách các thành phần trao đổi thông điệp. Đặc tả use case được viết theo hướng dẫn của Cockburn [2], gồm tác nhân, tiền điều kiện, hậu điều kiện, luồng chính, các luồng rẽ nhánh và ngoại lệ.

Mỗi đặc tả trong khóa luận được trình bày thành một bảng thống nhất. Luồng chính (basic flow) chia thành các cột theo tác nhân, mỗi dòng chỉ ghi một thao tác của một bên, nên người đọc thấy ngay ai làm gì ở bước nào. Luồng thay thế (alternative flow) là những cách khác để vẫn đạt mục tiêu, còn luồng ngoại lệ (exception flow) là những tình huống khiến use case dừng lại hoặc quay lại một bước trước. Cả hai được đánh số theo bước của luồng chính nơi chúng rẽ ra, ví dụ "6. Chưa đăng nhập" nghĩa là nhánh rẽ tại bước 6.

### Mô hình hóa chức năng và luồng dữ liệu

Bên cạnh UML, khóa luận dùng hai loại sơ đồ của phương pháp phân tích có cấu trúc. **Sơ đồ phân rã chức năng** (Functional Decomposition Diagram) chia chức năng tổng thể của hệ thống thành các nhóm chức năng và chức năng con theo dạng cây, mỗi nút cha là tổng hợp của các nút con. Sơ đồ này giúp kiểm tra phạm vi có bị bỏ sót hay trùng lặp không, trước khi đi vào chi tiết từng use case.

**Sơ đồ luồng dữ liệu** (Data Flow Diagram, DFD) biểu diễn dữ liệu đi vào, đi ra hệ thống và được xử lý ở đâu. DFD gồm bốn loại thành phần: tác nhân ngoài (hình chữ nhật), tiến trình xử lý (hình tròn), kho dữ liệu và luồng dữ liệu (mũi tên có nhãn). DFD mức 0, còn gọi là sơ đồ ngữ cảnh, coi toàn bộ hệ thống là một tiến trình duy nhất và chỉ thể hiện các luồng dữ liệu giữa hệ thống với các tác nhân ngoài. Mức này đủ để xác định ranh giới của hệ thống: dữ liệu nào hệ thống nhận từ người dùng, dữ liệu nào trao đổi với các hệ thống bên ngoài như cổng thanh toán hay dịch vụ AI.

## Kiểm thử và đánh giá

### Các mức kiểm thử phần mềm

Kiểm thử phần mềm thường được chia thành nhiều mức theo phạm vi của đối tượng được kiểm tra. **Kiểm thử đơn vị** kiểm tra một hàm hoặc một thành phần nhỏ một cách độc lập, thường được tự động hóa và chạy rất nhanh. **Kiểm thử tích hợp** kiểm tra sự phối hợp giữa nhiều thành phần, chẳng hạn một route HTTP cùng cơ sở dữ liệu và hàng đợi tin nhắn thật. **Kiểm thử hệ thống** kiểm tra toàn bộ sản phẩm đã ghép lại, từ giao diện tới máy chủ, theo đúng cách người dùng sử dụng. Cuối cùng, **kiểm thử chấp nhận** do người dùng hoặc chủ sản phẩm thực hiện để xác nhận sản phẩm đáp ứng yêu cầu.

Các mức này bổ sung cho nhau. Kiểm thử đơn vị và tích hợp phát hiện sớm lỗi logic và lỗi dữ liệu, nhưng không thấy được những lỗi chỉ xuất hiện khi người dùng thao tác thật trên màn hình, như một thông báo bị ghi đè hay một biểu mẫu bị xóa khi trang tải lại. Ngược lại, kiểm thử hệ thống thấy được các lỗi này nhưng tốn công hơn, nên chỉ nên tập trung vào các chức năng cốt lõi.

### Kỹ thuật thiết kế ca kiểm thử hộp đen

Kiểm thử hộp đen thiết kế ca kiểm thử từ đặc tả, không dựa vào mã nguồn. Hai kỹ thuật phổ biến là **phân vùng tương đương** và **phân tích giá trị biên**. Phân vùng tương đương chia miền dữ liệu vào thành các nhóm mà hệ thống được kỳ vọng xử lý giống nhau, rồi chọn một giá trị đại diện cho mỗi nhóm. Phân tích giá trị biên chọn các giá trị nằm ngay tại và sát hai bên ranh giới giữa các nhóm, vì lỗi thường xảy ra ở đó. Ví dụ, với quy tắc số tiền rút tối thiểu 10.000 đồng, hai giá trị biên cần thử là 9.999 đồng (phải bị từ chối) và 10.000 đồng (phải được chấp nhận).

Khi một quy tắc có nhiều giá trị biên, các giá trị này có thể được gom vào cùng một ca kiểm thử, mỗi giá trị kèm kết quả mong đợi riêng. Cách gom này giữ được độ phủ mà không làm danh sách ca kiểm thử phình to, và được áp dụng cho đợt kiểm thử hệ thống ở Chương 7.

### Chỉ số đánh giá độ chính xác của mô hình

Để đánh giá một bước có AI tham gia, khóa luận dùng một số chỉ số thống kê cơ bản. **Độ chính xác** (accuracy) là tỉ lệ kết quả đúng trên tổng số mẫu. **Độ chính xác dương** (precision) của một chính sách tự động là tỉ lệ kết quả đúng trong số những kết quả được chính sách đó cho đi tiếp mà không cần người kiểm tra. Vì bộ dữ liệu thử nghiệm thường nhỏ, mỗi tỉ lệ được báo cáo kèm **khoảng tin cậy Wilson 95%**, là khoảng giá trị mà tỉ lệ thật có khả năng nằm trong đó.

Mô hình ngôn ngữ thường tự báo một điểm "độ chắc chắn" cho câu trả lời của mình. Để biết điểm này có đáng tin không, có thể dùng **diện tích dưới đường cong ROC** (AUROC): AUROC bằng 1 nghĩa là điểm tự báo tách hoàn toàn câu trả lời đúng và sai, còn AUROC bằng 0,5 nghĩa là không tốt hơn đoán ngẫu nhiên. Khi so sánh hai cấu hình trên cùng một bộ ca, **kiểm định McNemar** được dùng để kiểm tra sự khác biệt có ý nghĩa thống kê hay không, dựa trên số ca mà chỉ một trong hai cấu hình làm đúng.
