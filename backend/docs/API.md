# API — Book Store

**Cập nhật 03/12/2026:** API Auth, Catalog, Cart, Checkout, Member, Admin, Blog/Content, thanh toán giả lập/thanh toán lại và các job đơn hàng S07/S08/S09 đã có. Phần backend còn lại chủ yếu là webhook SePay. Bảng trạng thái tổng thể và ghi chú route review được đặt ở [mục 5.20](#520-tiến-độ-backend-và-phần-còn-lại); thiết kế nghiệp vụ/schema xem [dbV2.md](dbV2.md).

**15/11/2026 — Bổ sung 30 API Member:** hồ sơ/địa chỉ, đơn hàng, yêu thích, review, khiếu nại, trả hàng/hoàn tiền, ngân hàng/giao dịch và upload ảnh. Xem [mục 5.19](#519-member--30-api-mới-15112026) và [ghi chú bàn giao](MEMBER_NOTES.md). Webhook SePay chưa triển khai; các worker đã có từ 03/12/2026 (mục 5.8).

**09/11/2026 - Xong Catalog cho khách và người dùng đăng nhập**

**26/11/2026 - Thêm 28 endpoint Blog/Content** (blog, trang tĩnh, liên hệ, newsletter và Admin CMS). Review thành viên thuộc nhóm Member ở mục 5.19.

Session này bổ sung 16 endpoint `GET` dưới `/api/v1`. [Mục 5.6](#56-catalog--khách--user) mô tả query và response cho từng route.

| Nhóm | Route đã thêm |
|---|---|
| Trang chủ và tìm kiếm (2) | `/home`, `/search/suggestions` |
| Sách và review (7) | `/books`, `/books/facets`, `/books/best-sellers`, `/books/new-arrivals`, `/books/{slug}`, `/books/{slug}/related`, `/books/{slug}/reviews` |
| Danh mục (3) | `/categories`, `/categories/{slug}`, `/categories/{slug}/books` |
| Tác giả và NXB (4) | `/authors`, `/authors/{id}`, `/authors/{id}/books`, `/publishers` |

Storefront và trang quản trị đã dùng API thật. Khi gọi API, lấy danh sách từ `data`, thông tin phân trang từ `meta`, truyền slug cho route review của sách và UUID cho route tác giả. Trang Shop có thể gửi `limit=8` để giữ kích thước trang hiện tại. Ví dụ sort giá tăng dùng `price_asc`.

Kiểm tra bàn giao đã đạt TypeScript, lint và build. Bộ test backend có 47 test đạt, gồm kiểm tra HTTP và Swagger của cả 16 route và truy vấn chỉ đọc trên Supabase. Một test tích hợp cho sách liên quan và review còn chờ DB có sách công khai. [Ghi chú kiểm chứng Catalog](CATALOG_NOTES.md)

## 1. Convention chung (khách / user)

| Mục | Quy ước |
|---|---|
| Base URL | `/api/v1` |
| Định dạng | JSON (UTF-8). Upload file dùng `multipart/form-data`. Tiền tệ VND, số nguyên (không số lẻ). |
| Xác thực | User: header `Authorization: Bearer <accessToken>`. Guest: không cần header. |
| Giỏ hàng Guest | Hỗ trợ hai cách (mục 4.1). Cách 1: giỏ lưu ở trình duyệt, lúc đặt hàng gửi `items`. Cách 2: header `X-Cart-Token: <cartToken>`; server trả `cartToken` ở lần thêm sản phẩm đầu tiên; FE lưu localStorage/cookie. Khi login/register gọi `POST /cart/merge`. |
| Đơn hàng Guest | `POST /orders` nhận `contact` + `shippingAddress` + `payment` (+ `items` nếu không dùng `X-Cart-Token`). Guest chỉ thanh toán banking, không coupon. Response có `trackingToken` để xem confirmation; sau đó tra cứu bằng `POST /orders/track` (`orderNumber` + `email`). |
| Response thành công | `{ "data": <object\|array>, "meta": { page, limit, total, totalPages } }` (`meta` chỉ có khi phân trang) |
| Response lỗi | `{ "error": { "code": "VALIDATION_ERROR", "message": "string", "details": [ { "field": "email", "message": "Invalid email" } ] } }` |
| Phân trang / sắp xếp | Query `page` (từ 1) và `limit` (1–100, mặc định 20). `sort` viết dạng `<tên>_<asc\|desc>`, ví dụ `created_desc`. Cùng một kiểu cho cả user và admin. |
| Quy ước ký hiệu | `*` = bắt buộc. `'a\|b'` = một trong các giá trị. `\|null` = có thể null. `<Tên>` = object chung, xem sheet Schemas. |
| Mã trạng thái chung | 401 chưa đăng nhập / token hết hạn · 403 không đủ quyền · 404 không tìm thấy · 409 trùng dữ liệu · 422 sai dữ liệu · 429 quá giới hạn request · 500 lỗi server |
| Access token | Sống 15 phút. Refresh token nằm trong cookie HttpOnly, dùng một lần (xoay vòng). |
| Id | uuid. |
| Sheets | API List (bảng chính, lọc theo Module/Role/Method) · Schemas (object dùng chung) · Summary (thống kê) |

## 2. Convention API Admin

| Mục | Quy ước |
|---|---|
| Base URL | `api/v1/admin` |
| Xác thực | Gửi header `Authorization: Bearer <accessToken>` cho mọi API, trừ `/auth/login` và `/auth/refresh`. Access token sống 15 phút. |
| Định dạng | `Content-Type: application/json; UTF-8`. Ngày giờ ISO 8601 UTC (`2026-10-12T03:15:00Z`). Ngày thuần `YYYY-MM-DD`. Tiền là số nguyên, đơn vị VND (không số lẻ). |
| Response thành công (1 bản ghi) | `{"data": {"id": "3f2b9c1e-7a41-4d8e-9b6a-0c5d2e8f1a37", "title": "Atomic Habits"}}` |
| Response thành công (danh sách) | `{ "data": [{"id": "3f2b9c1e-7a41-4d8e-9b6a-0c5d2e8f1a37"}], "meta": {"page": 1, "limit": 10, "total": 42, "totalPages": 5} }` |
| Response lỗi (mọi API) | `{ "error": { "code": "VALIDATION_ERROR", "message": "Dữ liệu không hợp lệ", "details": [{"field": "salePrice", "message": "Giá khuyến mãi phải nhỏ hơn giá gốc"}] } }` |
| Phân trang / sắp xếp | Giống API user: `page` (bắt đầu từ 1), `limit` (1–100, mặc định 20). `sort` viết dạng `<tên>_<asc\|desc>`, ví dụ `updated_desc`. |
| Ký hiệu | `{id}` trong endpoint = thay bằng id thật. `null` = không có giá trị. `—` = không áp dụng. |

## 3. Hướng dẫn test nhanh (Swagger)

Swagger (dev): `http://localhost:5000/docs` · API: `http://localhost:5000/api/v1`. Swagger có đủ schema thành công/lỗi cho từng API; file này là bản tổng hợp để rà soát nhanh sau mỗi session.

**Chuẩn bị:** `docker compose up -d` (Redis) · `.env` đủ (kể cả `MAIL_*`) · có sẵn một tài khoản admin (xem bên dưới) · `npm run start:dev` · mở `/docs`.

**Tạo tài khoản admin đầu tiên** (chưa có API/script tạo admin): đăng ký một user bình thường và xác thực OTP, rồi chạy trong Supabase SQL editor `update users set role = 'admin' where email = 'email-cua-ban';`. Các admin sau cấp bằng `PATCH /admin/users/{id}/role`.

**Gọi API cần đăng nhập:** gọi `POST /auth/login` (tài khoản khách) hoặc `POST /admin/auth/login` (tài khoản admin) → copy `accessToken` → nút **Authorize** → dán token (không gõ chữ `Bearer`). API có ổ khóa = cần token. Cookie refresh (HttpOnly) trình duyệt tự lưu/gửi; chỉ gửi đúng path (`/api/v1/auth` hoặc `/api/v1/admin/auth`), nên phải mở Swagger đúng origin của API.

**Kiểm tra Redis khi cần:**

```powershell
docker exec bookstore-redis redis-cli keys "*"                       # mọi khóa
docker exec bookstore-redis redis-cli keys "bl:*"                    # access token đã bị blacklist (xem ttl)
docker exec bookstore-redis redis-cli keys "rt:*"                    # refresh token đang sống
docker exec bookstore-redis redis-cli zrange bull:mail:failed 0 -1   # email gửi lỗi
```

**Lỗi thường gặp:**

| Hiện tượng | Cách xử lý |
|---|---|
| App không khởi động, báo `Thiếu biến môi trường` | Điền biến còn thiếu trong `.env` (xem `.env.example`) |
| `/health` có `redis` down | Chưa `docker compose up -d`, hoặc `REDIS_URL` sai |
| Không nhận email | `MAIL_PASS` phải là Gmail **App Password** (16 ký tự, bật 2FA); xem `bull:mail:failed`; kiểm tra Spam. BullMQ tự thử lại 3 lần |
| Authorize rồi vẫn 401 | Token hết hạn (15 phút) / đã đăng xuất / đã đổi mật khẩu → đăng nhập lại |
| `refresh` luôn 401 | Mở Swagger đúng origin API (`localhost:5000`); cookie chỉ gửi cho path của nó |
| Upload lỗi 500 `Upload Supabase thất bại` | Kiểm tra `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` và bucket đã tồn tại |

---

## 4. Các quyết định đã chốt (đã phản ánh ở mục 1–2)

| Chủ đề | Quyết định |
|---|---|
| Base URL | `/api/v1` cho **cả** khách và admin (admin: `/api/v1/admin/...`) |
| Phân trang | Một kiểu chung cho mọi vai trò: `page` (từ 1) và `limit` (1–100, mặc định 20); `meta` = `{ page, limit, total, totalPages }` |
| Sort | Query `sort` dạng `<tên>_<asc\|desc>` (ví dụ `created_desc`); chỉ nhận các tên được API liệt kê |
| Access token | 15 phút cho mọi vai trò (kể cả admin) |
| Id | uuid |
| Tiền tệ | VND, số nguyên (không số lẻ), khớp DB (`bigint`), `FE_BE_CONTRACT.md` và phí ship 30000 |
| Sai dữ liệu | HTTP 422 `VALIDATION_ERROR` kèm `details[{ field, message }]` |
| Đơn guest | Hỗ trợ cả hai cách (4.1) |
| Route không tồn tại | 404 `NOT_FOUND` đúng định dạng lỗi |

### 4.1 Giỏ và đơn Guest (Cart mục 5.7, Checkout & Order mục 5.8)

| | Hướng A — theo `dbV2.md` (G05, G09) | Hướng B — theo convention |
|---|---|---|
| Giỏ hàng | Lưu ở trình duyệt; lúc đặt hàng gửi `items` lên | Lưu trên server (Redis, theo `cartToken`, có hạn); header `X-Cart-Token`; `POST /cart/merge` khi login/register |
| Đặt hàng | `POST /orders` có `items[]` + `contact` + `shippingAddress` | `POST /orders` không cần `items` nếu có `X-Cart-Token` |
| Xem lại đơn | Chỉ nhận email thông báo trạng thái | `trackingToken` trong response đặt hàng + `POST /orders/track` (`orderNumber` + `email`, tra `orders.code` + `orders.guest_email`) |

`POST /orders` chấp nhận cả `items[]` lẫn `X-Cart-Token`; không có cái nào thì 422. Luật guest dùng chung: chỉ banking, không coupon, bắt buộc email và SĐT, không review/khiếu nại/trả hàng. Không cần đổi schema.

---

## 5. Danh sách API đã làm

Mọi endpoint nằm sau `/api/v1`. **Role:** `Public` = không cần token · `User` = mọi tài khoản đã đăng nhập · `Admin` = `role = admin` (user thường → 403). `<…>` = object ở mục 6. Mọi API còn có thể trả **429** (vượt 100 request/phút/IP) và **500** — không lặp lại ở cột lỗi. JSON mẫu ở cột Response thành công đã bọc `{ "data": … }`.

### 5.1 Hệ thống

| Module | Role | Method | Endpoint | Mô tả | Path / Query params | Request body | Response thành công | Lỗi có thể trả về | Ghi chú nghiệp vụ |
|---|---|---|---|---|---|---|---|---|---|
| System | Public | GET | `/health` | Kiểm tra Postgres, Redis, hàng đợi mail | — | — | `200` `{"data":{"status":"ok","database":"up","redis":"up","mailQueue":"up"}}` | — | Luôn HTTP 200; `status: "degraded"` khi có thành phần down (giá trị là `{"down":"<lý do>"}`) |
| Settings | Public | GET | `/settings` | Cấu hình hệ thống cho FE hiển thị | — | — | `200` `{"data":{"return_window_days":7,"shipping_fee":30000,"low_stock_threshold":5,"banking_qr_ttl_minutes":10,"refused_restock_days":7}}` | — | Đọc bảng `system_settings`, cache Redis 60 giây. Tiền VND |

### 5.2 Auth — khách / user

| Module | Role | Method | Endpoint | Mô tả | Path / Query params | Request body | Response thành công | Lỗi có thể trả về | Ghi chú nghiệp vụ |
|---|---|---|---|---|---|---|---|---|---|
| Auth | Public | POST | `/auth/register` | G06 Đăng ký, gửi OTP qua email | — | `{"fullName":"Nguyễn Văn A","email":"user@example.com","password":"Matkhau123","confirmPassword":"Matkhau123"}` | `201` `{"data":{"message":"Đã gửi mã OTP tới email, vui lòng xác thực"}}` | `409 CONFLICT` email đã đăng ký<br>`422 VALIDATION_ERROR` (password < 8 ký tự hoặc thiếu chữ/số; `confirmPassword` không khớp; field lạ)<br>`429 TOO_MANY_REQUESTS` gửi OTP quá nhanh | Tài khoản tạo ở trạng thái `unverified`. Email tự chuyển chữ thường. Đăng ký lại email chưa xác thực: cập nhật thông tin + gửi OTP mới. OTP 6 số lưu băm ở Redis, sống 10 phút; gửi lại cách ≥ 60 giây, tối đa 5 lần/giờ. Mật khẩu băm argon2 |
| Auth | Public | POST | `/auth/verify-otp` | G07 Xác thực email, tự đăng nhập | — | `{"email":"user@example.com","otp":"123456"}` | `200` `{"data":{"accessToken":"eyJhbGciOi…","user":<UserProfile>}}` + `Set-Cookie: refresh_token` | `422 VALIDATION_ERROR` (định dạng)<br>`422 INVALID_OTP` sai mã / không ở trạng thái cần OTP<br>`422 OTP_EXPIRED` hết hạn hoặc chưa gửi<br>`422 OTP_ATTEMPTS_EXCEEDED` sai ≥ 5 lần, mã bị hủy | Thành công: `status → active`, `emailVerifiedAt` ghi lại. Refresh token KHÔNG nằm trong body |
| Auth | Public | POST | `/auth/resend-otp` | Gửi lại OTP xác thực | — | `{"email":"user@example.com"}` | `200` `{"data":{"message":"Nếu email hợp lệ, mã xác thực đã được gửi"}}` | `422 VALIDATION_ERROR`<br>`429 TOO_MANY_REQUESTS` (< 60 giây hoặc > 5 lần/giờ) | Luôn trả thông báo trung tính, không lộ email có tồn tại / đã xác thực |
| Auth | Public | POST | `/auth/login` | G08 Đăng nhập web khách | — | `{"email":"user@example.com","password":"Matkhau123"}` | `200` `{"data":{"accessToken":"eyJhbGciOi…","user":<UserProfile>}}` + `Set-Cookie: refresh_token` | `401 INVALID_CREDENTIALS`<br>`403 EMAIL_NOT_VERIFIED` (đã gửi OTP → FE sang bước nhập OTP)<br>`403 ACCOUNT_LOCKED` (admin khóa)<br>`403 CUSTOMER_ONLY` đúng mật khẩu nhưng là tài khoản admin (không cấp cookie)<br>`422 VALIDATION_ERROR`<br>`429 TOO_MANY_REQUESTS` (sai 5 lần → khóa 15 phút) | Không nhận `role = admin`: admin đăng nhập ở `/admin/auth/login`. Bộ đếm sai theo email nằm ở Redis; đúng mật khẩu thì xóa bộ đếm. Trong lúc bị khóa, đúng mật khẩu vẫn 429. Cookie `refresh_token`: HttpOnly, path `/api/v1/auth`, 7 ngày |
| Auth | Public (cookie) | POST | `/auth/refresh` | Làm mới token | — | — (đọc cookie `refresh_token`) | `200` `{"data":{"accessToken":"eyJhbGciOi…","user":<UserProfile>}}` + cookie mới | `401 INVALID_REFRESH_TOKEN` thiếu cookie / sai / hết hạn / đã dùng / bị thu hồi / tài khoản không còn `active` / là tài khoản admin | Xoay vòng: mỗi refresh token dùng một lần. Cookie của cổng admin KHÔNG dùng được ở đây |
| Auth | User | POST | `/auth/logout` | Đăng xuất phiên hiện tại | — | — | `200` `{"data":{"message":"Đã đăng xuất"}}` | `401 UNAUTHORIZED` | Access token vào blacklist Redis (`bl:<jti>`) tới khi hết hạn; xóa refresh token + cookie |
| Auth | User | POST | `/auth/logout-all` | Đăng xuất mọi thiết bị | — | — | `200` `{"data":{"message":"Đã đăng xuất khỏi mọi thiết bị"}}` | `401 UNAUTHORIZED` | Xóa mọi `rt:<userId>:*`, đặt mốc `revoked-before`: mọi access token cấp trước đó mất hiệu lực (cả phiên admin) |
| Auth | Public | POST | `/auth/forgot-password` | M14 Gửi OTP đặt lại mật khẩu | — | `{"email":"user@example.com"}` | `200` `{"data":{"message":"Nếu email hợp lệ, mã xác thực đã được gửi"}}` | `422 VALIDATION_ERROR` | Luôn trả thông báo trung tính (kể cả bị giới hạn tốc độ). Chỉ tài khoản `active` nhận OTP (mục đích `reset_password`) |
| Auth | Public | POST | `/auth/reset-password` | M14 Đặt lại mật khẩu bằng OTP | — | `{"email":"user@example.com","otp":"123456","newPassword":"Matkhau456"}` | `200` `{"data":{"message":"Đặt lại mật khẩu thành công, vui lòng đăng nhập"}}` | `422 VALIDATION_ERROR`<br>`422 INVALID_OTP` / `OTP_EXPIRED` / `OTP_ATTEMPTS_EXCEEDED` | Thu hồi mọi phiên, xóa bộ đếm/khóa đăng nhập. FE chuyển về màn hình đăng nhập |
| Auth | User | POST | `/auth/change-password` | M13 Đổi mật khẩu | — | `{"oldPassword":"Matkhau123","newPassword":"Matkhau456"}` | `200` `{"data":{"message":"Đổi mật khẩu thành công, vui lòng đăng nhập lại"}}` | `401 UNAUTHORIZED`<br>`422 VALIDATION_ERROR` (`details`: `oldPassword` sai; `newPassword` trùng cũ hoặc sai quy tắc) | Thu hồi mọi phiên kể cả phiên hiện tại; xóa cookie; FE bắt đăng nhập lại |
| Auth | User | GET | `/auth/me` | Hồ sơ tài khoản đang đăng nhập | — | — | `200` `{"data":<UserProfile>}` | `401 UNAUTHORIZED`<br>`404 NOT_FOUND` tài khoản đã bị xóa | Không bao giờ trả `passwordHash` |
| Upload | User | POST | `/uploads/avatar` | Upload ảnh đại diện của chính mình | — | `multipart/form-data`: `file*` (jpeg/png/webp, ≤ 2MB) | `201` `{"data":{"url":"https://<project>.supabase.co/storage/v1/object/public/avatars/<userId>/1729814400000.webp"}}` | `401 UNAUTHORIZED`<br>`413 PAYLOAD_TOO_LARGE` > 10MB<br>`422 VALIDATION_ERROR` (`file`: thiếu / sai loại / quá 2MB / không phải ảnh) | Ảnh xoay đúng chiều, thu nhỏ tối đa 1600px, chuyển webp. Chỉ trả URL; ghi vào `users.avatar_url` bằng `PATCH /users/me`. Dùng cho cả `user` và `admin` |

### 5.3 Admin — đăng nhập

| Module | Role | Method | Endpoint | Mô tả | Path / Query params | Request body | Response thành công | Lỗi có thể trả về | Ghi chú nghiệp vụ |
|---|---|---|---|---|---|---|---|---|---|
| Admin / Auth | Public | POST | `/admin/auth/login` | Đăng nhập trang quản trị | — | `{"email":"admin@bookstore.local","password":"Matkhau123"}` | `200` `{"data":{"accessToken":"eyJhbGciOi…","user":<UserProfile>}}` + `Set-Cookie: admin_refresh_token` | `401 INVALID_CREDENTIALS`<br>`403 ADMIN_ONLY` đúng mật khẩu nhưng không phải admin (không cấp cookie)<br>`403 ACCOUNT_LOCKED` / `EMAIL_NOT_VERIFIED`<br>`422 VALIDATION_ERROR`<br>`429 TOO_MANY_REQUESTS` | Cookie riêng `admin_refresh_token` (HttpOnly, path `/api/v1/admin/auth`) nên không đè phiên web khách. Ghi `audit_logs` `admin.login`. Chung bộ đếm sai 5 lần/15 phút với cổng khách. Tạo admin đầu tiên: xem mục 3 (đổi `role` bằng SQL) |
| Admin / Auth | Public (cookie) | POST | `/admin/auth/refresh` | Làm mới token admin | — | — (đọc cookie `admin_refresh_token`) | `200` `{"data":{"accessToken":"eyJhbGciOi…","user":<UserProfile>}}` + cookie mới | `401 INVALID_REFRESH_TOKEN` (kể cả khi tài khoản đã bị hạ xuống `user`) | Vai trò đọc lại từ DB mỗi lần refresh |
| Admin / Auth | Admin | POST | `/admin/auth/logout` | Đăng xuất trang quản trị | — | — | `200` `{"data":{"message":"Đã đăng xuất"}}` | `401 UNAUTHORIZED`<br>`403 FORBIDDEN` | Blacklist access token hiện tại + xóa refresh admin + cookie |
| Admin / Auth | Admin | GET | `/admin/auth/me` | Thông tin admin đang đăng nhập (header/sidebar) | — | — | `200` `{"data":<UserProfile>}` | `401 UNAUTHORIZED`<br>`403 FORBIDDEN`<br>`404 NOT_FOUND` | — |

### 5.4 Admin — quản lý người dùng (A09)

| Module | Role | Method | Endpoint | Mô tả | Path / Query params | Request body | Response thành công | Lỗi có thể trả về | Ghi chú nghiệp vụ |
|---|---|---|---|---|---|---|---|---|---|
| Admin / Users | Admin | GET | `/admin/users` | Danh sách người dùng | Query: `page`, `limit` (≤ 100), `keyword` (email/họ tên), `role='user'\|'admin'`, `status='unverified'\|'active'\|'locked'`, `sort` = `created\|last_login\|email\|full_name` + `_asc\|_desc` (mặc định `created_desc`) | — | `200` `{"data":[<AdminUserRow>],"meta":{"page":1,"limit":20,"total":42,"totalPages":3}}` | `401 UNAUTHORIZED`<br>`403 FORBIDDEN`<br>`422 VALIDATION_ERROR` (`limit` > 100, `sort` ngoài danh sách, enum sai) | `keyword` tìm không phân biệt hoa thường, ký tự `%` `_` được escape (tìm đúng nghĩa đen) |
| Admin / Users | Admin | GET | `/admin/users/{id}` | Chi tiết một người dùng | Path: `id` (uuid) | — | `200` `{"data":<AdminUserRow>}` | `401`<br>`403`<br>`404 NOT_FOUND`<br>`422 VALIDATION_ERROR` (`id` không phải uuid) | — |
| Admin / Users | Admin | PATCH | `/admin/users/{id}/status` | Khóa / mở khóa tài khoản | Path: `id` (uuid) | `{"status":"locked","reason":"Vi phạm điều khoản"}` (`status*`: `active\|locked`; `reason` ≤ 500 ký tự, được cắt khoảng trắng, để trống coi như không có) | `200` `{"data":<AdminUserRow>}` (đã đổi trạng thái) | `401`<br>`403`<br>`404 NOT_FOUND`<br>`422 VALIDATION_ERROR` (tự khóa mình; đã ở trạng thái đó; `status` ngoài `active\|locked`) | Khóa: thu hồi mọi phiên ngay (token đang dùng → 401); đăng nhập → `403 ACCOUNT_LOCKED`. Mở khóa: về `active` nếu đã xác thực email, ngược lại `unverified`. Ghi `audit_logs` `user.lock` / `user.unlock` (kèm `reason`) |
| Admin / Users | Admin | PATCH | `/admin/users/{id}/role` | Đổi vai trò user ↔ admin | Path: `id` (uuid) | `{"role":"admin"}` (`role*`: `user\|admin`) | `200` `{"data":<AdminUserRow>}` | `401`<br>`403`<br>`404 NOT_FOUND`<br>`422 VALIDATION_ERROR` (tự đổi vai trò mình; đã đúng vai trò; cấp admin cho tài khoản chưa `active`) | Thu hồi mọi phiên của người bị đổi để token mới mang vai trò mới. Ghi `audit_logs` `user.role_change` (trước/sau) |

**Khách hàng (`/admin/customers`)** — chỉ tài khoản `role=user` chưa xóa; id của admin hoặc không tồn tại → `404`.

| Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|
| GET | `/admin/customers` | `page`, `limit`, `keyword` (họ tên không dấu / email / SĐT), `status`, `sort` = `created\|name\|spent\|orders\|email\|full_name\|last_login` + `_asc\|_desc` (mặc định `created_desc`) | Mỗi dòng: `AdminUserRow` + `orderCount`, `completedCount`, `totalSpent` (chỉ đơn `completed`), `lastOrderAt` |
| GET | `/admin/customers/stats` | `{total,active,unverified,locked}` | — |
| GET | `/admin/customers/{id}` | `AdminUserRow` | Số liệu mua hàng: `GET /admin/users/{id}/stats`; lịch sử đơn: `GET /admin/users/{id}/orders` |
| PUT | `/admin/customers/{id}` | `{fullName, phone}` | `fullName` 1–100 (đã cắt khoảng trắng); `phone` 8–15 ký tự, chữ số, có thể bắt đầu `+`, hoặc `null`. Chỉ ghi hai cột này (không đè trạng thái khóa). Audit `customer.update` |
| PATCH | `/admin/customers/{id}/status` | `{status:'active'\|'locked', reason?}` | Như `PATCH /admin/users/{id}/status`; audit `user.lock`/`user.unlock` kèm trạng thái cũ thật |

### 5.5 Admin — công cụ kiểm tra (mail, Storage)

| Module | Role | Method | Endpoint | Mô tả | Path / Query params | Request body | Response thành công | Lỗi có thể trả về | Ghi chú nghiệp vụ |
|---|---|---|---|---|---|---|---|---|---|
| Admin / Mail | Admin | POST | `/admin/mail/test` | Gửi email thử | — | `{"to":"you@example.com"}` | `201` `{"data":{"jobId":"12"}}` | `401`<br>`403`<br>`422 VALIDATION_ERROR` | Chỉ đẩy job vào hàng đợi BullMQ `mail`; 201 chưa đảm bảo thư đã tới (xem hộp thư / `bull:mail:failed`). Thử lại 3 lần, backoff 5s |
| Admin / Uploads | Admin | POST | `/admin/uploads/test/{bucket}` | Upload thử vào một bucket | Path: `bucket='books'\|'avatars'\|'reviews'\|'support-evidence'` | `multipart/form-data`: `file*` (jpeg/png/webp) | `201` `{"data":{"bucket":"books","value":"https://<project>.supabase.co/storage/v1/object/public/books/test/a1b2c3d4.webp"}}` | `401`<br>`403`<br>`413 PAYLOAD_TOO_LARGE` > 10MB<br>`422 VALIDATION_ERROR` (`bucket` không tồn tại; `file` thiếu / sai loại / vượt giới hạn bucket) | Bucket public trả URL; `support-evidence` (private) trả đường dẫn tương đối (vd `test/a1b2c3d4.webp`). Giới hạn: books/reviews 5MB, avatars 2MB, support-evidence 10MB. File nằm trong `test/` — xóa tay sau khi thử |
| Admin / Uploads | Admin | GET | `/admin/uploads/test/signed-url` | Sinh Signed URL xem ảnh private | Query: `path*` (đường dẫn trong `support-evidence`) | — | `200` `{"data":{"url":"https://<project>.supabase.co/storage/v1/object/sign/support-evidence/test/a1b2c3d4.webp?token=…"}}` | `401`<br>`403`<br>`422 VALIDATION_ERROR` (`path` thiếu hoặc không tồn tại) | URL hết hạn sau 30 phút |

Các API profile/địa chỉ/ngân hàng và toàn bộ nhóm Admin đã được bổ sung ở các mục 5.9–5.17 và 5.19. Các phần backend còn lại hiện được tổng hợp ở mục 5.20.

---

### 5.6 Catalog — khách / user

Catalog hỗ trợ đăng nhập tùy chọn: không gửi Authorization thì là guest; nếu gửi phải là Bearer token hợp lệ, nếu sai/hết hạn/thu hồi trả `401 UNAUTHORIZED`. Khi nhận diện user, mọi `BookCard` có thêm `isFavorited`; guest không có field này. Swagger khai báo cả lựa chọn anonymous và Bearer.

Các endpoint đọc Catalog bên dưới là GET, không nhận body. Thành viên gửi cảm nhận bằng `POST /books/{bookId}/reviews` ở mục 5.19. Response theo envelope chung; endpoint có path trả thêm 404 `NOT_FOUND` nếu đối tượng không tồn tại hoặc sách không công khai. Shape chi tiết xem Swagger và `FE_BE_CONTRACT.md`.

| Endpoint | Query | Response trong `data` |
|---|---|---|
| `/home` | — | `{ categories: CategoryNode[], bestSellers: BookCard[], newArrivals: BookCard[] }`, tối đa 8 sách mỗi nhóm |
| `/books` | Bộ lọc sách bên dưới | `BookCard[]` + `meta` |
| `/books/facets` | Bộ lọc sách; page/limit/sort không tác động kết quả | `{ categories, authors, publishers, availability, priceRange }` |
| `/books/best-sellers` | Bộ lọc sách; ghi đè sort = `sold_desc` | `BookCard[]` + `meta` |
| `/books/new-arrivals` | Bộ lọc sách; ghi đè sort = `created_desc` | `BookCard[]` + `meta` |
| `/books/{slug}` | — | `BookDetail`, gồm tối đa 5 sách liên quan; tăng `viewCount` nguyên tử |
| `/books/{slug}/related` | `limit` mặc định 5, từ 1–20 | `BookCard[]` |
| GET `/books/{slug}/reviews` | `rating` 1–5, `hasImage`, `verifiedOnly`, `sort=created_desc\|created_asc`, `page`, `limit` | `ReviewView[]` + `meta`, chỉ `approved` |
| GET `/reviews` (thêm 03/12/2026) | Như trên | Review mới nhất toàn shop: `ReviewView` + `book {id, slug, title, coverUrl}`; chỉ `approved` của sách còn bán |
| `/recommendations` (thêm 03/12/2026) | `limit` mặc định 5, từ 1–20 | `BookCard[]`, không phân trang; cá nhân hóa khi đăng nhập |
| `/categories` | — | `CategoryNode[]`, cây danh mục |
| `/categories/{slug}` | — | `CategoryNode` và con trực tiếp |
| `/categories/{slug}/books` | Bộ lọc sách; categoryId lấy từ path | `BookCard[]` + `meta`, gồm sách ở danh mục con |
| `/authors` | `q`, `sort=name_asc\|name_desc\|created_desc`, `page`, `limit` | `AuthorDetail[]` + `meta` |
| `/authors/{id}` | Path UUID | `AuthorDetail` |
| `/authors/{id}/books` | Bộ lọc sách; authorId lấy từ path | `BookCard[]` + `meta` |
| `/publishers` | Như `/authors` | `PublisherBrief[]` + `meta` |
| `/search/suggestions` | `q` bắt buộc ≥ 2 ký tự sau trim, ≤ 100; `limit` mặc định 8, từ 1–20 cho mỗi nhóm | `{ books: [{id,slug,title}], authors: AuthorBrief[], publishers: PublisherBrief[] }` |

**Bộ lọc sách:** `q` (tùy chọn, sau trim 2–100 ký tự), `categoryId`, `authorId`, `publisherId` (UUID), `minPrice`, `maxPrice` (VND nguyên ≥ 0, không vượt số nguyên an toàn JavaScript; min ≤ max), `minRating` (1–5), `inStock` (true/false), `page` mặc định 1, `limit` mặc định 20 (1–100). `sort` chỉ nhận `created_desc` (mặc định), `price_asc`, `price_desc`, `sold_desc`, `rating_desc`, `title_asc`; các tên cũ `newest`, `bestselling`, `rating` trả 422.

- Giá lọc/sort là `salePrice ?? price`. Danh mục cha bao gồm con. `inStock=false` chỉ lấy sách hết hàng. Mọi sort có ID làm tiêu chí phụ để ổn định thứ tự.
- Chỉ sách `active` và chưa xóa mềm xuất hiện ở mọi API sách. Sách hết hàng vẫn công khai. Tìm tên sách/tác giả/NXB không phân biệt dấu và hoa thường; ký tự LIKE `%`, `_`, `\` được escape.
- Facet: mỗi phần tử danh mục/tác giả/NXB có `{id,name,slug,count}`. Bỏ filter của chính nhóm đang tính; danh mục cha đếm cả sách con, không đếm trùng. Chỉ trả nhóm có sách phù hợp. `availability` luôn có `in_stock`, `out_of_stock`; `priceRange` bỏ cả min/max giá và trả `{min:null,max:null}` khi rỗng. Không cộng các count danh mục/tác giả để suy ra tổng sách vì quan hệ nhiều-nhiều.
- Related: ưu tiên cùng danh mục, tiếp theo cùng tác giả; sau đó bán chạy và ID. Loại chính sách đang xem; không có ứng viên trả `[]`.
- Gợi ý (M15): điểm = 2 nếu chung tác giả + 1 nếu chung danh mục (so với sách đã đặt mua hoặc yêu thích) + độ phổ biến từ 0–1 (số bản giao trong 30 ngày + lượt yêu thích trong 30 ngày, chia cho giá trị cao nhất của sách đang bán). Hòa điểm xét `soldCount`, rồi sách mới hơn. "Đã đặt mua" là đơn `pending_confirmation`, `confirmed`, `shipping`, `delivered`, `completed`; sách đã đặt mua hoặc yêu thích bị loại. Khách và người chưa có lịch sử nhận danh sách phổ biến chung. Sách hết hàng vẫn có thể xuất hiện. Không dùng lượt xem; tính trực tiếp mỗi lần gọi, không có job hay bảng riêng.
- `verifiedOnly=true` chỉ review đã mua; `false` chỉ review chưa mua; bỏ query để lấy cả hai. `hasImage` có cách dùng tương tự. Không hỗ trợ sort helpful.
- `/home` chưa có hero/banner. Bán chạy theo `soldCount` toàn thời gian, không phải xu hướng 30 ngày. Mới về dựa trên `createdAt`, không phải năm xuất bản.
- Catalog guest chỉ gồm các API đọc ở bảng trên. CRUD sách, danh mục/tác giả/NXB, kho và duyệt review do các module Admin; gửi review do Member. Đọc thử và book requests chưa làm; `/search` tổng hợp không có trong phạm vi, chỉ có `/search/suggestions`.

### 5.7 Cart — 7 API (10/11/2026)

Base `/api/v1`. CRUD chấp nhận Guest hoặc Bearer JWT. Member luôn dùng giỏ DB của chính mình. Guest dùng Redis gửi `X-Cart-Token`; lần thêm đầu không gửi header và nhận `data.cartToken`. Token hết hạn sau 7 ngày tính từ lần ghi gần nhất. GET không có token trả giỏ rỗng. FE cũng có thể duy trì giỏ local và chỉ gọi merge sau khi đăng nhập.

| Method | Route | Input | Thành công |
|---|---|---|---|
| GET | `/cart` | — | 200 CartView |
| POST | `/cart/items` | `{bookId, quantity, selected?}`, quantity nguyên dương, mặc định selected=true cho dòng mới | 201 CartView, cộng thêm số lượng |
| PATCH | `/cart/items/{itemId}` | `{quantity?, selected?}`, ít nhất một trường; quantity là số lượng cuối | 200 CartView |
| DELETE | `/cart/items/{itemId}` | UUID dòng giỏ từ items[].id | 200 CartView |
| DELETE | `/cart` | — | 200 CartView rỗng |
| POST | `/cart/merge` | Bearer, `Idempotency-Key` (UUID). Giỏ local gửi `{items:[{bookId,quantity,selected?}]}` (1–500 dòng); giỏ Redis gửi X-Cart-Token và body {} | 200 CartView + adjustments |
| POST | `/cart/promo` | Bearer, `{code,paymentMethod}`, phương thức cod/banking | 200 `{code, discountAmount, newTotal}` |

Các kết quả đều nằm trong `data`. CartView gồm `items` và `selectedSubtotal` bằng tổng số lượng × giá hiện tại (salePrice ?? price) của các dòng được chọn, kể cả dòng có cảnh báo. FE hiển thị cảnh báo trước checkout. Khi giá thay đổi kể từ lúc thêm hoặc xác nhận số lượng/chọn lại, trả `price_changed`. Hết hàng, thiếu tồn và sách bị ẩn/xóa mềm lần lượt trả `out_of_stock`, `insufficient_stock`, `unavailable`; ưu tiên cảnh báo khả dụng trước giá. Dòng cũ chưa lưu mốc giá bắt đầu theo dõi khi cập nhật.

Merge bảo toàn trạng thái chọn của dòng Member đã có, cộng sách Guest tối đa theo tồn. `adjustments[]` trả `{bookId, requested, accepted}` (số lượng từ nguồn Guest) cho dòng chỉ nhận một phần hoặc bỏ qua. Giữ nguyên key và payload khi retry. Sau thành công mới bỏ dữ liệu Guest trên FE. Token đã gộp không được dùng cho giỏ khác.

Promo tính trên các dòng đã chọn, kiểm tra khả dụng, thời hạn, mức chi tối thiểu, phương thức, giới hạn lượt toàn hệ thống và mỗi thành viên. Phần trăm làm tròn xuống VND, áp trần và giới hạn bằng tạm tính. `newTotal = selectedSubtotal - discountAmount + shipping_fee`. FE bỏ mã bằng cách xóa mã đang chọn. Orders sẽ kiểm tra lại và ghi lượt sử dụng lúc đặt đơn.

Lỗi: 401 JWT thiếu/sai cho route yêu cầu đăng nhập (JWT sai cũng trả 401 trên CRUD); 404 sách hoặc dòng giỏ không thuộc giỏ hiện tại; 409 vượt tồn, dòng đã chọn không khả dụng khi tính promo hoặc dùng lại key cho dữ liệu khác; 410 GONE với token Guest hết hạn/đã gộp; 422 VALIDATION_ERROR cho input sai, nguồn merge không hợp lệ hoặc coupon không đủ điều kiện.

Triển khai DB cần migration `20261110000001_cart_merge.sql` trước khi chạy Cart (giá tham chiếu và biên nhận merge). Cart không giữ tồn. Hạ tầng hiện có: PostgreSQL và Redis.

### 5.8 Checkout & Order — 5 route cho 8 mục PDF (10/11/2026)

| Method và route (sau /api/v1) | Request | Response trong data |
|---|---|---|
| GET /payment-methods/available | Guest hoặc Bearer | Mảng {code,name}. Guest: banking; Member: cod, banking |
| POST /checkout/quote | payment.method, nguồn giỏ, couponCode tùy chọn cho Member | 200 items, subtotal, discountAmount, shippingFee, totalAmount, currency=VND |
| POST /orders | Các trường quote + expectedTotal, idempotencyKey (UUID v4), thông tin nhận hàng, note tùy chọn | 201 orderId, orderNumber, status, thông tin nhận hàng, snapshot items, các khoản tiền, method, paymentStatus, transferRef, qrCodeUrl, expiresAt, qrExpired. Guest nhận thêm trackingToken |
| GET /orders/confirmation/{orderNumber} | Guest gửi query token=trackingToken (hạn 24 giờ), Member gửi Bearer của chủ đơn | 200 chi tiết như lúc đặt, cập nhật trạng thái và hạn QR |
| POST /orders/track | {orderNumber,email} cho đơn Guest | 200 orderNumber, status, timeline[{status,at}]. Sai thông tin trả chung 404. Tối đa 10 lần/phút/IP |

**Nguồn giỏ.** Guest local gửi items[{bookId,quantity}]. Guest Redis gửi header X-Cart-Token, chỉ lấy các dòng đã chọn. Guest phải dùng đúng một nguồn. Member dùng dòng đã chọn trong giỏ DB, API bỏ qua X-Cart-Token. Giá được tính lại ở cả quote và tạo đơn. Phí giao hàng lấy từ shipping_fee.

**Ví dụ body đặt đơn** (thay UUID, phí và expectedTotal bằng dữ liệu thực; FE lấy expectedTotal từ quote):

```json
{"payment":{"method":"banking"},"items":[{"bookId":"c0bc3f51-e6eb-4e13-acce-fd62be75a2ca","quantity":1}],"contact":{"email":"guest@example.com","phone":"0912345678"},"shippingAddress":{"recipientName":"An","addressLine":"Hà Nội"},"expectedTotal":130000,"idempotencyKey":"1cd0972a-66b0-4a70-af60-d35b1f33fa75"}
```

```json
{"payment":{"method":"banking"},"contact":{"email":"guest@example.com","phone":"0912345678"},"shippingAddress":{"recipientName":"An","addressLine":"Hà Nội"},"expectedTotal":130000,"idempotencyKey":"c38a31f0-d771-47d7-a250-a75fbc0bd5f0"}
```

Ví dụ thứ hai cần header X-Cart-Token. Ví dụ Member (Bearer):

```json
{"payment":{"method":"cod"},"addressId":"c0bc3f51-e6eb-4e13-acce-fd62be75a2ca","couponCode":"GIAM10","expectedTotal":120000,"idempotencyKey":"580a1e8e-c82a-4cc6-a5ee-6198de0f753b"}
```

**Retry.** Giữ nguyên key và payload khi thử lại cùng lần đặt. Backend trả lại đơn, kể cả sau khi giỏ đã dọn. Cùng key với payload khác, tổng tiền khác quote hoặc thiếu tồn trả 409. Input không hợp lệ trả 422. Địa chỉ không thuộc user, đơn không tồn tại hoặc không đủ thông tin xem confirmation trả 404.

**Thanh toán giả lập và thanh toán lại (03/12/2026).** Mọi response đơn (đặt hàng, confirmation, đơn của tôi) có thêm `paymentSimulator` (boolean).

| Method và route (sau /api/v1) | Request | Response trong data |
|---|---|---|
| POST /orders/{orderNumber}/simulate-payment | `{outcome:"success"\|"fail", token?}`. Chỉ khi `PAYMENTS_SIMULATOR=true`, ngược lại 404 | 200 chi tiết đơn (như confirmation) |
| POST /orders/{orderNumber}/retry-payment | `{token?}`. Luôn bật | 200 chi tiết đơn |

Quyền như confirmation: Member phải là chủ đơn (Bearer), Guest gửi `token` = trackingToken trong body; sai trả 404. `success` ghi một giao dịch `SIM-<uuid>` đúng số tiền: payment `success`, đơn `pending_payment → confirmed`, lịch sử actor `system`, gửi email sau commit; gọi lại khi đã trả không tạo giao dịch mới. `fail` chuyển payment `pending → failed`; retry chuyển `failed → pending`, giữ nguyên QR và `expiresAt`. Đã hết hạn, đơn không còn chờ thanh toán hoặc đơn COD trả 409. Khi bật simulator mà chưa cấu hình SePay, `qrCodeUrl` là ảnh giữ chỗ `/placeholder-qr.svg` của FE. **Không bật simulator khi nhận đơn thật.**

Xử lý giao dịch nằm ở `PaymentsService.applyBankTransaction()` (phân loại `matched/overpaid/underpaid/late/unmatched`, ghi `record_payment_webhook_event`); webhook SePay sau này chỉ cần thêm route và kiểm tra chữ ký.

**Thanh toán ở giai đoạn hiện tại.** COD vào pending_confirmation. Banking vào pending_payment, dùng mã đơn làm nội dung chuyển khoản. Backend cần SEPAY_BANK và SEPAY_ACCOUNT để tạo URL QR (thiếu cấu hình trả 503 và rollback, trừ khi bật simulator). Hạn QR = thời điểm tạo payment + banking_qr_ttl_minutes, mặc định 10 phút. Khi đọc lại confirmation từ mốc hết hạn, payment đang chờ có qrExpired=true và qrCodeUrl=null. FE dừng đếm ngược theo expiresAt. Webhook xác nhận tiền thuộc giai đoạn sau. Hết hạn mà chưa trả: job đơn hàng hủy đơn và trả lại tồn/coupon, chỉ khi bật `ORDER_JOBS_ENABLED` (xem dưới).

**Job đơn hàng (03/12/2026).** Tắt mặc định; đặt `ORDER_JOBS_ENABLED=true` để quét mỗi 30 giây (hàng đợi BullMQ `order-jobs`). Mỗi đơn một transaction, khóa đơn đang đúng trạng thái cũ; lịch sử ghi actor `system`. Không có endpoint mới.

| Job | Điều kiện | Tác động |
|---|---|---|
| S07 | `pending_payment`, payment `pending`/`failed`, đã tới `expires_at` | `cancelled`; cộng kho (`cancel_release`); trả lượt coupon (`released_at`, `used_count - 1`); payment `expired` |
| S08 | `delivery_refused` quá `refused_restock_days` ngày | `returned`; cộng kho (`refused_return`); payment COD `failed`, banking đã trả giữ `success` |
| S09 | `delivered` quá `return_window_days` ngày, không có yêu cầu trả `requested`/`approved` | `completed` |

Mốc bật lần đầu lưu ở `system_settings.order_jobs_enabled_at` (không trả qua `GET /settings`). Đơn đã đủ điều kiện **trước** mốc này vẫn được xử lý nhưng không gửi email; đơn đến hạn sau đó có email `order-status`. Job tác động lên mọi đơn trong `DATABASE_URL`.

**Sau commit.** Backend đưa email xác nhận vào hàng đợi. Nếu thao tác đưa vào hàng đợi lỗi, đơn vẫn thành công và backend ghi cảnh báo. FE chỉ xóa giỏ local khi đã nhận đơn. Với Redis, backend đánh dấu các dòng đã mua trước commit và đối chiếu sự tồn tại của đơn dưới khóa giỏ khi dọn; lần đọc/ghi giỏ tiếp theo có thể hoàn tất dọn sau gián đoạn.

## 5.9 (12/11/2026) Xong toàn bộ API Admin

Nguồn chuẩn: `docs/dbV2.md`. Đề xuất FE ở `docs/draft_admin.md` chỉ tham khảo — các khác biệt so với draft được ghi ở cuối mục này. Tên trường đồng bộ 100% với DB (camelCase hóa các cột snake_case), không thêm bảng/trường nào ngoài schema. Chi tiết request/response/enum đầy đủ xem Swagger (`/docs`, nhóm tag `Admin / …`); các bảng dưới đây chỉ tóm tắt route và quy tắc nghiệp vụ chính.

| Nhóm route | Số endpoint | Mục |
|---|---|---|
| Reviews | 5 | 5.12 |
| Inventory & nhập kho | 9 | 5.13 |
| Coupons | 7 | 5.14 |
| Reports | 7 | 5.15 |
| Complaints | 4 | 5.16 |
| Returns | 4 | 5.16 |
| Audit logs | 1 | 5.17 |
| Settings store | 2 | 5.17 |
| Dashboard | 5 | 5.9 (dưới) |
| Tìm nhanh | 1 | 5.9 (dưới) |
| Chuông thông báo | 1 | 5.9 (dưới) |
| Books, Categories, Authors, Publishers, Lookups | 24 | 5.10 |
| Upload ảnh sách | 1 | 5.10 |

### Admin — Dashboard & tìm nhanh

| Module | Role | Method | Endpoint | Mô tả | Query | Ghi chú |
|---|---|---|---|---|---|---|
| Admin / Dashboard | Admin | GET | `/admin/dashboard/summary` | 4 thẻ KPI: doanh thu, đơn hàng, khách mới, sách đã bán | `from?`, `to?` (YYYY-MM-DD, giờ VN, mặc định 30 ngày) | Doanh thu/sách đã bán tính theo đơn `completed`; đơn hàng theo đơn tạo trong range; khách mới = tài khoản `user` tạo trong range, đã xác thực email, chưa xóa. Mỗi KPI có `changePct` so với kỳ liền trước cùng độ dài (`null` nếu kỳ trước = 0) |
| Admin / Dashboard | Admin | GET | `/admin/dashboard/sales-chart` | Doanh thu theo thời gian | như `/admin/reports/revenue` | Gọi lại `AdminReportsService.revenue` |
| Admin / Dashboard | Admin | GET | `/admin/dashboard/recent-orders` | Đơn mới nhất | `limit?` (1–20, mặc định 5) | — |
| Admin / Dashboard | Admin | GET | `/admin/dashboard/low-stock` | Sách tồn thấp | `limit?` (1–20, mặc định 10) | Sách chưa xóa, `status ≠ discontinued`, `stock ≤ low_stock_threshold` (cùng quy tắc với `/admin/inventory/stats`), sort stock tăng |
| Admin / Dashboard | Admin | GET | `/admin/dashboard/top-selling` | Top sách bán chạy | `from?`, `to?` (như summary, mặc định 30 ngày), `limit?` (1–20, mặc định 5) | Gọi lại best-sellers với cùng range |
| Admin / Search | Admin | GET | `/admin/search` | Tìm nhanh toàn cục | `q*` (≥ 2 ký tự sau trim, ≤ 100) | Trả `{books,orders,users}`, mỗi nhóm tối đa 5. `books` (kèm `authors`): tên (không dấu), slug, tác giả; `orders` (kèm `recipientName`): mã, người nhận, SĐT, email guest, tên/email tài khoản; `users`: chỉ khách hàng (không gồm admin), theo họ tên/email/SĐT |
| Admin / Notifications | Admin | GET | `/admin/notifications` | Số việc đang chờ (chuông trên header) | — | Trả `{returnRequests, complaints, contactMessages, reviews, orders, total}`: yêu cầu trả hàng `requested`, khiếu nại `new`, tin liên hệ `new`, đánh giá `pending`, đơn `pending_confirmation`. Tính trực tiếp từ dữ liệu, không có bảng thông báo hay trạng thái đã đọc |

### 5.10 Admin — Catalog bổ sung (uploads)

Tồn kho không sửa qua nhóm Books (xem 5.13). Xóa sách là **xóa mềm**; sách đã xóa không xuất hiện trong danh sách, không tính vào `bookCount` và mọi thao tác trên nó trả `404`. Mọi thao tác ghi đều ghi `audit_logs`.

**Sách**

| Method | Endpoint | Query / Body | Quy tắc |
|---|---|---|---|
| GET | `/admin/books` | `q` (tên không dấu, slug, tên tác giả; ≤100), `status`, `categoryId`, `authorId`, `publisherId`, `inStock`; `sort` = `created\|updated\|title\|price\|stock\|sold` + `_asc\|_desc` (`price` = giá bán thực tế) | Dòng: `{id,title,slug,price,salePrice,coverUrl,status,stock,soldCount,ratingAvg,ratingCount,publisher,authors[],categories[],createdAt,updatedAt}` |
| GET | `/admin/books/{id}` | | Thêm `description,pageCount,publishYear,language,favoriteCount,viewCount,imageUrls[]` |
| POST | `/admin/books` | `title*` (≤255), `price*` (0–1.000.000.000), `slug?` (≤280, bỏ trống thì tự sinh), `salePrice?` (≤ `price`), `description?` (≤20.000), `coverUrl?`, `publisherId?`, `pageCount?` (1–100.000), `publishYear?` (1000–3000), `language?` (≤20), `status?`, `authorIds?`/`categoryIds?` (≤10, phần tử đầu là chính), `imageUrls?` (≤10), `initialStock?` (0–1.000.000, chỉ khi tạo) | Trùng `slug` → `409` |
| PUT | `/admin/books/{id}` | Như POST, gửi đủ mọi trường (không có `initialStock`) | `imageUrls` thay toàn bộ gallery |
| DELETE | `/admin/books/{id}` | | Xóa mềm |
| POST | `/admin/books/bulk-action` | `{action:'activate'\|'hide'\|'discontinue'\|'delete', ids[1–100]}` | `200` kèm `{succeeded, failed:[{id,reason}]}` |

**Danh mục, tác giả, nhà xuất bản** — cùng bộ route `GET`, `GET {id}`, `POST`, `PUT {id}`, `DELETE {id}` (categories và authors có thêm `POST bulk-action` với `{action:'delete', ids[1–100]}`).

| Nhóm | Lọc / sort | Body | Quy tắc |
|---|---|---|---|
| `/admin/categories` | `q`, `level=top\|sub`; `sort` = `name\|created\|updated\|books\|order` (mặc định `sortOrder`; `order` = thứ tự shop) | `name*` (≤100), `slug?` (≤120), `parentId?`, `sortOrder?` (0–10.000) | Tối đa 2 cấp; còn sách hoặc danh mục con → `409` |
| `/admin/authors` | `q`; `sort` = `name\|created\|updated\|books` | `name*` (≤150), `slug?` (≤160), `bio?`, `avatarUrl?` | Còn sách → `409` |
| `/admin/publishers` | `q`; `sort` như authors | `name*` (≤150), `slug?` (≤160) | Còn sách → `409` |

Dòng trả về có `bookCount` (và `parentName` với danh mục). `GET /admin/lookups` trả danh sách rút gọn cho dropdown: `{categories:[{id,name,parentId}], authors:[{id,name}], publishers:[{id,name}], bookStatuses}`. `POST /admin/categories/bulk-action` và `POST /admin/authors/bulk-action` (`{action:'delete', ids[]}`) trả `{succeeded, failed[]}`; với danh mục, danh mục con được xóa trước nên chọn cả cha lẫn con vẫn xóa được.

**Upload**

| Module | Role | Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|---|---|
| Admin / Uploads | Admin | POST | `/admin/uploads/images` | Upload ảnh sách (bìa/gallery) | `multipart/form-data`: `file*` (jpeg/png/webp ≤ 5MB). Lưu `covers/<yyyymm>/<nanoid>.webp` bucket `books`. Trả `{url}` — gửi lại trong `coverUrl`/`imageUrls` khi tạo/sửa sách |

### 5.11 Admin — Orders & Customers (đã có từ trước, bổ sung doc)

Xem Swagger tag `Admin / Orders`, `Admin / Users`. Tóm tắt: `GET /admin/orders` (lọc `status`, `paymentMethod`, `from`/`to` — mỗi đầu mút độc lập, giờ VN; `q` khớp mã đơn, tên/SĐT người nhận, tên tài khoản, email tài khoản hoặc guest; sort `created`/`total`), `GET /admin/orders/status-counts` (đủ 9 trạng thái), `GET /admin/orders/{id}`, `GET /admin/orders/{id}/history`, `PATCH /admin/orders/{id}/status` (luồng bảng 3.1 dbV2: `pending_confirmation→confirmed→shipping→delivered|delivery_refused→completed`; không hủy thủ công). `GET /admin/users/{id}/orders`, `GET /admin/users/{id}/stats` (`totalSpent` chỉ tính đơn `completed`).

### 5.12 Admin — Reviews (A05)

| Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|
| GET | `/admin/reviews/stats` | `{total,pending,approved,rejected}` | — |
| GET | `/admin/reviews` | Lọc `status`, `rating` (1–5), `bookId`, `q` (tên sách, tiêu đề review, tên/email người viết); sort `created\|rating` | Mỗi dòng có `imageUrls`, `reviewedAt`, `reviewedByName`; gồm cả review của sách đã xóa |
| GET | `/admin/reviews/{id}` | Chi tiết | — |
| PATCH | `/admin/reviews/{id}/status` | `{status:'approved'\|'rejected', rejectReason?}` | `rejectReason` bắt buộc khi `rejected`; không cho đặt lại trạng thái đang có; set `reviewedBy`/`reviewedAt`; trigger DB tự tính lại `rating_avg`/`rating_count`; gửi mail `review-rejected`; audit `review.approve`/`review.reject`. Người khác vừa đổi trạng thái → `409` |
| POST | `/admin/reviews/bulk-action` | `{action:'approve'\|'reject', ids[], rejectReason?}` | `ids` 1–100. Trả `200 {succeeded, failed[]}` kể cả khi một số id lỗi, `failed[].reason` là lý do cụ thể; audit `review.bulk_action` |

Khác draft_admin: trạng thái `approved/rejected` (không có `published/hidden`), không có `publish/hide` riêng.

### 5.13 Admin — Inventory & nhập kho (A01 phần kho)

| Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|
| GET | `/admin/inventory/stats` | `{totalBooks,lowStock,outOfStock,lowStockThreshold}` | `totalBooks` = sách chưa xóa. `lowStock` = chưa xóa, `status ≠ discontinued`, `stock ≤ threshold` (gồm hết hàng). `outOfStock` = tập con `stock = 0` |
| GET | `/admin/inventory` | Lọc `q` (tên sách/tác giả), `categoryId`, `stockState=in\|low\|out`; sort `stock\|title\|updated` | Dòng: `{bookId,title,slug,coverUrl,status,stock,soldCount,price,salePrice,authors[],categories[],lowStockThreshold,updatedAt}`. `low`/`out` theo quy tắc ở `stats`; `in` = `stock > threshold` |
| POST | `/admin/inventory/{bookId}/adjustments` | `{type:'increase'\|'decrease'\|'set', quantity, note?}` | `increase/decrease` ≥1, `set` đặt tồn về đúng giá trị. Ghi `stock_movements` (`type=adjustment`), audit `inventory.adjust`. Trừ vượt tồn → `422` |
| GET | `/admin/inventory/{bookId}` | `{bookId,title,slug,coverUrl,status,stock,deleted,authors[]}` | Kể cả sách đã xóa mềm (`deleted=true`) |
| GET | `/admin/inventory/{bookId}/movements` | Lịch sử biến động tồn kho | Paged, mới nhất trước; kể cả sách đã xóa mềm. Mỗi dòng có `refType`, `refId`, `refLabel` (order/return: mã đơn; import: nhà cung cấp, `null` nếu phiếu không ghi) |
| POST | `/admin/inventory/imports` | Phiếu nhập kho `{supplierName?, note?, items:[{bookId,quantity,unitCost}]}` | 1–100 dòng, `bookId` không lặp, `quantity` 1–1.000.000, `unitCost` 0–1.000.000.000; sách đã xóa → `422`; `supplierName`/`note` được trim, rỗng → `null`; cộng tồn + ghi `stock_movements` (`type=import`); audit `inventory.import` |
| GET | `/admin/inventory/imports` | Danh sách phiếu nhập | Paged; lọc `q` (nhà cung cấp/ghi chú, không dấu); sort `created\|cost` (mặc định `created_desc`) |
| GET | `/admin/inventory/imports/{id}` | Chi tiết phiếu nhập kèm items | — |

Khác draft_admin: không có PATCH ngưỡng tồn thấp theo từng sách (draft #51) — ngưỡng là **global** (`system_settings.low_stock_threshold`), chỉnh qua `PUT /admin/settings/store` (5.17). Route lịch sử tách riêng `/movements` thay vì GET cùng path adjustments (draft #50).

### 5.14 Admin — Coupons (A02)

Route `/admin/coupons` (không phải `/admin/promotions` như draft). Field đúng tên cột DB: `discountType` (`percent|fixed`), `discountValue`, `maxDiscount`, `minOrderAmount`, `paymentMethod`, `startsAt`/`endsAt`, `usageLimit`, `perUserLimit`, `usedCount`, `isActive`. **`state`** (`active|scheduled|expired|disabled`) là trạng thái **dẫn xuất** từ `isActive`/`startsAt`/`endsAt`, không lưu DB.

| Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|
| GET | `/admin/coupons/stats` | `{total,active,scheduled,expired,disabled}` | — |
| GET | `/admin/coupons` | Lọc `q` (mã hoặc mô tả, không dấu, ≤100), `state`, `discountType`; sort `created\|updated\|code\|starts\|ends\|used` | — |
| GET | `/admin/coupons/{id}` | Chi tiết | — |
| POST | `/admin/coupons` | Tạo | `code` tự in hoa, 3–30 ký tự `[A-Z0-9_-]`; `percent` ≤100; `maxDiscount` chỉ dùng với `percent`; `endsAt` > `startsAt`; trùng `code` → 409; số tiền/số lượt ≤ 1.000.000.000; `description` ≤ 500; `startsAt`/`endsAt` dạng `YYYY-MM-DD[Thh:mm:ssZ]`, ngày phải có thật; audit `coupon.create` |
| PUT | `/admin/coupons/{id}` | Sửa (gửi đủ như POST) | Nếu `usedCount>0`: cấm đổi `code`/`discountType`/`discountValue` (409); `usageLimit` mới phải ≥ `usedCount`; kiểm tra trên dòng đã khóa (`FOR UPDATE`, cùng khóa với checkout); audit `coupon.update` (trước/sau) |
| PATCH | `/admin/coupons/{id}/status` | `{isActive}` | audit `coupon.toggle` |
| DELETE | `/admin/coupons/{id}` | Xóa | Chỉ khi `usedCount=0` và không đơn / `coupon_usages` nào tham chiếu, ngược lại 409; audit `coupon.delete` (kèm bản trước khi xóa) |

### 5.15 Admin — Reports (A08)

Query chung mọi endpoint: `from?`, `to?` (YYYY-MM-DD, giờ VN, mặc định 30 ngày), `groupBy?=day|week|month` (mặc định `day`, áp dụng cho `revenue`/`orders-over-time`). `period` là ngày đầu của kỳ: tuần bắt đầu thứ Hai, tháng bắt đầu ngày 1 (có thể sớm hơn `from`, số liệu vẫn chỉ tính trong khoảng); kỳ không có đơn thì không có dòng. Mọi GET cache Redis 180 giây theo tham số (`cache:report:<name>:<hash>`), `export` đọc cùng cache.

| Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|
| GET | `/admin/reports/summary` | `{totalRevenue,completedOrders,totalOrders,averageOrderValue,newCustomers,bankingExpiredRate,pendingRefundAmount}` | Doanh thu **chỉ tính đơn `completed`** theo `completed_at` (khác draft "đã thanh toán"); `pendingRefundAmount` = Σ `refund_amount` của `return_requests.status='approved'` (chờ khách điền STK); `newCustomers` tính như KPI khách mới của dashboard |
| GET | `/admin/reports/revenue` | `[{period,revenue,orderCount}]` | Đơn `completed` theo `completed_at` |
| GET | `/admin/reports/orders-by-status` | Đủ 9 trạng thái kể cả 0 đơn | Đơn tạo trong range |
| GET | `/admin/reports/orders-over-time` | `[{period,orderCount}]` | Mọi trạng thái, theo `created_at` |
| GET | `/admin/reports/best-sellers` | Top sách theo số lượng bán | `limit?` (1–50, mặc định 10); đơn `completed` |
| GET | `/admin/reports/coupons` | Hiệu quả mã giảm giá `[{code,description,discountType,usedCount,totalDiscount}]` | Bỏ lượt đã hoàn (`coupon_usages.released_at`) |
| GET | `/admin/reports/export` | Xuất CSV | `report=revenue\|orders-over-time\|orders-by-status\|best-sellers\|coupons`, cùng `from`/`to`/`groupBy`; `limit?` cho `best-sellers`. UTF-8 BOM, mở được bằng Excel; luôn có dòng tiêu đề. Ô chữ luôn trong ngoặc kép; chỗ có thể thành công thức (đầu ô hoặc sau `;`/tab/xuống dòng là `=`, `+`, `-`, `@`) được chèn `'` |

Khác draft_admin: không làm report tồn kho riêng (đã có `/admin/inventory/stats`); thêm report hiệu quả coupon, `pendingRefundAmount`, `bankingExpiredRate` trong summary.

### 5.16 Admin — Complaints & Returns (A06, A07)

| Module | Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|---|
| Admin / Complaints | GET | `/admin/complaints/stats` | `{total,new,inProgress,resolved,rejected}` | — |
| Admin / Complaints | GET | `/admin/complaints` | Lọc `status`,`type`,`q` (mã/chủ đề/email); sort `created` | — |
| Admin / Complaints | GET | `/admin/complaints/{id}` | Chi tiết | `imageUrls` (mảng, có thể rỗng) chỉ gồm ảnh còn ký được; `missingImages` = số ảnh đã mất trên Storage |
| Admin / Complaints | PATCH | `/admin/complaints/{id}/status` | `{status:'in_progress'\|'resolved'\|'rejected', resolutionNote?}` | Luồng `new→in_progress\|resolved\|rejected`, `in_progress→resolved\|rejected`; `resolved`/`rejected` là trạng thái cuối; `resolutionNote` bắt buộc khi vào trạng thái cuối, được cắt khoảng trắng và giới hạn 2000 ký tự ở mọi trạng thái; gửi mail `complaint-reply`; audit `complaint.status_change`. Người khác vừa đổi trạng thái → `409` |
| Admin / Returns | GET | `/admin/return-requests/stats` | `{requested,approved,rejected,completed,total}` | — |
| Admin / Returns | GET | `/admin/return-requests` | Lọc `status`, `q` (mã đơn); sort `created` | Gồm cả yêu cầu của tài khoản đã xóa mềm |
| Admin / Returns | GET | `/admin/return-requests/{id}` | Chi tiết kèm items đơn | `imageUrls` chỉ gồm ảnh còn ký được; `missingImages` = số ảnh đã mất trên Storage (không làm lỗi cả trang) |
| Admin / Returns | PATCH | `/admin/return-requests/{id}/decision` | `{decision:'approve'\|'reject', adminNote?}` | Chỉ xử lý khi `status='requested'`. `approve`: đơn `delivered→returned`, cộng lại tồn kho (`stock_movements type=return`), `refundAmount = subtotal - discountAmount` (không hoàn ship). `reject`: `adminNote` bắt buộc. Gửi mail `return-decision`; audit `return.approve`/`return.reject`. Yêu cầu đã được xử lý hoặc đơn không còn `delivered` → `409` (trước đây 422) |

### 5.17 Admin — Audit logs & Settings store (A04)

| Module | Method | Endpoint | Mô tả | Ghi chú |
|---|---|---|---|---|
| Admin / Audit logs | GET | `/admin/audit-logs` | Lọc `q` (tên không dấu / email admin, hành động, id đối tượng; ≤100), `adminId`, `action` (khớp tiền tố), `entityType`, `from`/`to` (mỗi đầu mút độc lập); sort `created`, mặc định `created_desc` | Chỉ đọc; `id` là bigint dạng chuỗi; vẫn trả tên admin đã bị xóa |
| Admin / Settings | GET | `/admin/settings/store` | `{return_window_days,shipping_fee,low_stock_threshold,banking_qr_ttl_minutes,refused_restock_days}` | Key snake_case giống `GET /settings` công khai |
| Admin / Settings | PUT | `/admin/settings/store` | 5 field tùy chọn (camelCase) | Gửi field nào cập nhật field đó; audit `settings.update` |

Không làm `/admin/settings/account` (draft #65–67): hồ sơ admin dùng `GET /admin/auth/me` + `POST /auth/change-password` sẵn có.

### 5.18 Blog, trang tĩnh, liên hệ & newsletter

Tất cả endpoint dùng base `/api/v1`; response theo envelope chung ở mục 1. Bài blog biên tập do Admin quản lý, còn cảm nhận/đánh giá khách hàng về sách dùng `reviews` (mục 5.6 và 5.12). `topic` và `tags` của blog độc lập với thể loại sách. Bài popular xếp theo lượt xem tích lũy; lượt xem **chỉ** tăng khi gọi `POST /blog/posts/{slug}/view` (storefront lưu đệm bài viết nên lệnh GET không phản ánh số người đọc).

**HTML bài viết** được làm sạch khi tạo/sửa và khi trả cho trang công khai: giữ thẻ định dạng, liên kết, ảnh; bỏ script, style, iframe, thuộc tính sự kiện và URL `javascript:`/`data:`. Nếu sau khi làm sạch không còn chữ hoặc ảnh thì trả `422`. Giới hạn 50 000 ký tự. `slug` không được là `featured` hoặc `popular`; `coverImageUrl` phải là URL `http(s)`.

| Role | Method | Endpoint | Request / query | Ghi chú |
|---|---|---|---|---|
| Public | GET | `/blog/posts` | `page`, `limit`, `topic`, `tag` | Danh sách published mới nhất |
| Public | GET | `/blog/posts/featured` | `page`, `limit`, `topic`, `tag` | Chỉ bài `isFeatured=true` |
| Public | GET | `/blog/posts/popular` | `page`, `limit`, `topic`, `tag` | `viewCount` giảm dần |
| Public | GET | `/blog/posts/{slug}` | — | Chi tiết published; **không** đếm lượt xem |
| Public | POST | `/blog/posts/{slug}/view` | — | Trình duyệt gọi khi người đọc mở bài; trả `{slug,viewCount}` |
| Public | GET | `/pages/{slug}` | — | About, FAQ, chính sách và trang tĩnh |
| Public / User | POST | `/contact` | `{name,email,phone?,subject,message}` | User tùy chọn; Guest nhận `{id,accessToken}` để tra cứu, Member xem trong tài khoản; không gửi email |
| Public | POST | `/contact/messages/track` | `{id,accessToken}` | Guest xem trạng thái và phản hồi; token không đặt trong URL |
| Public | POST | `/newsletter/subscribe` | `{email}` | Không gửi email xác nhận; trả `unsubscribeToken`, đăng ký lại kích hoạt lại cùng email và cấp token mới |
| Public | POST | `/newsletter/unsubscribe` | `{token}` | Hủy idempotent; DB chỉ lưu hash token |
| User | GET | `/me/saved-articles` | `page`, `limit` | Danh sách bài blog đã lưu |
| User | GET | `/me/saved-articles/{postId}` | — | `{postId,saved}` |
| User | POST | `/me/saved-articles/{postId}` | — | Lưu bài published; gọi lặp không tạo bản ghi trùng |
| User | DELETE | `/me/saved-articles/{postId}` | — | Bỏ lưu |
| User | GET | `/me/contact-messages` | `page`, `limit` | Tin liên hệ và phản hồi của chính Member |
| User | GET | `/me/contact-messages/{id}` | — | Chỉ xem liên hệ thuộc tài khoản mình |
| Admin | GET | `/admin/blog/posts` | `page`, `limit`, `status`, `topic`, `tag`, `q`, `sort` (`created\|published\|title\|views` + `_asc\|_desc`) | Danh sách quản trị, mặc định mới tạo trước |
| Admin | GET | `/admin/blog/posts/stats` | — | `{total,draft,published,archived}` |
| Admin | POST | `/admin/blog/posts` | `title,slug,content`; tùy chọn `excerpt,coverImageUrl,topic,tags,status,isFeatured` | Tạo bài; publish lần đầu tự ghi `publishedAt` |
| Admin | GET | `/admin/blog/posts/{id}` | — | Chi tiết cả draft/archived |
| Admin | PATCH | `/admin/blog/posts/{id}` | Các field cần cập nhật | Chỉ ghi field được gửi (không đè `view_count`); `excerpt`/`topic`/`coverImageUrl` nhận `null` để xóa |
| Admin | DELETE | `/admin/blog/posts/{id}` | — | Xóa bài và các bản ghi saved liên quan |
| Admin | GET | `/admin/pages` | `page`, `limit` | Danh sách trang tĩnh |
| Admin | POST | `/admin/pages` | `{slug,title,content}` | Tạo trang |
| Admin | GET | `/admin/pages/{id}` | — | Chi tiết trang |
| Admin | PATCH | `/admin/pages/{id}` | Các field cần cập nhật | Cập nhật About/FAQ/chính sách |
| Admin | DELETE | `/admin/pages/{id}` | — | Xóa trang |
| Admin | GET | `/admin/contact-messages` | `page`, `limit`, `status`, `q`, `sort` (`created_desc\|created_asc`) | Danh sách lọc được |
| Admin | GET | `/admin/contact-messages/stats` | — | `{total,new,inProgress,replied,closed}` |
| Admin | GET | `/admin/contact-messages/{id}` | — | Chi tiết tin liên hệ |
| Admin | PATCH | `/admin/contact-messages/{id}/status` | `{status:'new'\|'in_progress'\|'replied'\|'closed'}` | Đã trả lời: chỉ `replied\|closed`; chưa trả lời: chỉ `new\|in_progress\|closed`; sai → `422` |
| Admin | POST | `/admin/contact-messages/{id}/reply` | `{reply}` | Lưu (hoặc thay) phản hồi, chuyển `replied`; không gửi email; tin đã đóng → `409` |

Lỗi chuẩn: `401` token sai/thiếu hoặc token tra cứu không hợp lệ; `403` sai vai trò; `404` không tìm thấy bản ghi; `409 CONFLICT` slug trùng; `422 VALIDATION_ERROR` sai input/UUID; `429` giới hạn request. Các thao tác quản trị ghi `audit_logs`.

### Email mới thêm cho các luồng trên

`review-rejected` `{bookTitle, reason}`, `return-decision` `{orderCode, approved, refundAmount?, note?}` — xem `mail/templates/index.ts`.

### 5.19 Member — 30 API mới (15/11/2026)

Tất cả cần Bearer access token. Dữ liệu được giới hạn theo người đang đăng nhập; không nhận `userId` từ client. ID không thuộc người dùng trả chung 404. Route dưới đây nằm sau `/api/v1`. Swagger có DTO request/response và lỗi; [ghi chú triển khai và kiểm thử](MEMBER_NOTES.md).

| Nhóm | Method | Endpoint | Request / ghi chú |
|---|---|---|---|
| Hồ sơ | PATCH | `/users/me` | `fullName?`, `phone?`, `birthDate?` (YYYY-MM-DD), `avatarUrl?`; ba trường cuối cho phép null để xóa. Chỉ sửa trường được gửi; trả về hồ sơ đầy đủ; body rỗng → 422. Dùng cho cả `user` và `admin`. Không sửa email/role/status |
| Địa chỉ | GET | `/users/me/addresses` | Mảng địa chỉ, mặc định trước |
| Địa chỉ | POST | `/users/me/addresses` | `recipientName`, `phone`, `addressLine`; `label?`, `isDefault?` |
| Địa chỉ | PATCH | `/users/me/addresses/{id}` | Các trường như POST, chỉ gửi trường cần sửa |
| Địa chỉ | DELETE | `/users/me/addresses/{id}` | Xóa; tự chọn mặc định thay thế nếu cần |
| Địa chỉ | PATCH | `/users/me/addresses/{id}/default` | Không body |
| Đơn hàng | GET | `/users/me/orders` | Phân trang; `status?`, `paymentMethod?`, `sort?` |
| Đơn hàng | GET | `/users/me/orders/{orderNumber}` | Chi tiết đơn của tôi, snapshot items, payment, timeline, cờ thao tác |
| Đơn hàng | POST | `/users/me/orders/{orderNumber}/complete` | 200; không body; `delivered → completed`. Retry đơn completed không ghi thêm lịch sử/mail |
| Yêu thích | GET | `/users/me/favorites` | Phân trang sách active, chưa xóa; thông tin nằm trong `book` |
| Yêu thích | PUT | `/users/me/favorites/{bookId}` | 200 `{bookId,isFavorited,favoriteCount}`; thêm lặp không tăng count |
| Yêu thích | DELETE | `/users/me/favorites/{bookId}` | 200 như trên; bỏ lặp vẫn thành công |
| Review | POST | `/books/{bookId}/reviews` | `rating` 1–5; `title?`, `content?`, `imageUrls?`. Path dùng UUID sách; GET review công khai đã có vẫn dùng slug. Chỉ role `user` (Admin nhận 403) |
| Review | GET | `/users/me/reviews` | Phân trang, `status?`, `bookId?`, `sort?`; gồm pending/approved/rejected; mỗi dòng có `bookSlug` (null khi sách không còn bán) |
| Review | GET | `/users/me/reviews/{id}` | Chi tiết của tôi, gồm `rejectReason` |
| Khiếu nại | POST | `/users/me/complaints` | `type`, `subject`, `content`; `orderId?`, `imageUrls?` |
| Khiếu nại | GET | `/users/me/complaints` | Phân trang, `status?`, `type?`, `sort?`; mỗi dòng có `orderCode` (null nếu không gắn đơn) |
| Khiếu nại | GET | `/users/me/complaints/{id}` | Nội dung, ảnh (bỏ qua ảnh đã mất trên Storage), `orderCode`, phản hồi `resolutionNote` và trạng thái |
| Trả hàng | POST | `/users/me/return-requests` | `orderId`, `reason`, `imageUrls` (1–5 ảnh), `sealConfirmed=true` |
| Trả hàng | GET | `/users/me/return-requests` | Phân trang, `status?`, `sort?` |
| Trả hàng | GET | `/users/me/return-requests/{id}` | Chi tiết yêu cầu, ảnh và snapshot thông tin hoàn tiền |
| Hoàn tiền | POST | `/users/me/return-requests/{id}/refund` | 200; `bankName`, `bankAccountNumber`, `bankAccountName`; `saveAsDefault?` |
| Ngân hàng | GET | `/users/me/bank-accounts` | Mảng tài khoản, mặc định trước |
| Ngân hàng | POST | `/users/me/bank-accounts` | `bankName`, `accountNumber`, `accountName`; `isDefault?` |
| Ngân hàng | PATCH | `/users/me/bank-accounts/{id}` | Sửa một phần các trường như POST |
| Ngân hàng | DELETE | `/users/me/bank-accounts/{id}` | Không thay đổi snapshot hoàn tiền cũ |
| Ngân hàng | PATCH | `/users/me/bank-accounts/{id}/default` | Không body |
| Giao dịch | GET | `/users/me/transactions` | Phân trang; `kind?=payment|refund`, `sort?`; hợp nhất payments và yêu cầu hoàn approved/completed |
| Upload | POST | `/uploads/reviews` | Multipart `file`: jpeg/png/webp ≤ 5MB. Trả `{url}` công khai |
| Upload | POST | `/uploads/support-evidence` | Multipart `file`: jpeg/png/webp ≤ 10MB. Trả `{url}` là **đường dẫn private**, gửi nguyên giá trị trong `imageUrls` |

**Quy ước chung.** POST tạo tài nguyên trả 201; hai thao tác complete/refund trả 200. GET/PATCH/PUT/DELETE trả 200. Danh sách có phân trang dùng `page`, `limit` và `sort=created_desc|created_asc` (mặc định mới nhất trước). Riêng sổ địa chỉ/ngân hàng trả mảng không phân trang. Input sai trả 422; trạng thái không phù hợp, vượt 10 địa chỉ, review/ngân hàng trùng trả 409.

**Hồ sơ và địa chỉ.** Tái sử dụng `GET /auth/me`, `POST /auth/change-password`, `POST /uploads/avatar`. Avatar phải là ảnh do chính người dùng upload. SĐT 8–15 chữ số, có thể bắt đầu bằng `+` (tổng độ dài tối đa 15); ngày sinh không được ở tương lai. Khi còn địa chỉ phải có đúng một mặc định. Địa chỉ đầu tiên tự mặc định. Không đặt `isDefault=false` cho địa chỉ mặc định hiện tại; chọn địa chỉ khác làm mặc định. Xóa mặc định chọn địa chỉ tạo gần nhất còn lại. Ngân hàng áp dụng cùng quy tắc mặc định; không cho lưu trùng tên ngân hàng (không phân biệt hoa thường) + số tài khoản trong cùng user. Số tài khoản là chuỗi chữ/số, giữ số 0 đầu.

**Đơn hàng.** Dùng `orderNumber` như Checkout. Chi tiết có timeline `{status,at}`, `returnRequest` rút gọn và `returnDeadline`, `canRequestReturn`, `canComplete`, `needsRefundForm`. Không có hủy thủ công. Hoàn tất sớm chỉ khi delivered và không còn yêu cầu requested/approved; yêu cầu rejected không chặn hoàn tất. Banking vẫn chỉ phản ánh trạng thái DB, chưa có webhook tự xác nhận.

**Review.** Không bắt buộc mua hàng. Mỗi user/sách tối đa một review, kể cả review bị từ chối. Nhãn Đã mua hàng chụp lúc viết từ đơn delivered/completed chứa sách. Review mới pending, Admin duyệt mới công khai. Chưa có sửa/xóa review. Review toàn shop: `GET /reviews` (mục 5.6).

**Ảnh.** Tối đa 5 ảnh/review hoặc phiếu. Review/khiếu nại có thể không kèm ảnh; trả hàng cần ít nhất 1 ảnh. Chỉ nhận ảnh tồn tại trong đúng bucket và thư mục của người dùng. DB lưu đường dẫn private cho minh chứng; GET chi tiết Member và Admin trả signed URL hạn 30 phút. Tải lại chi tiết để làm mới URL; không gửi signed URL trở lại khi tạo phiếu.

**Trả hàng / hoàn tiền.** Chỉ đơn Member delivered, chưa có yêu cầu, trước mốc `deliveredAt + return_window_days`; đúng mốc hết hạn không được tạo. Mỗi đơn một yêu cầu, rejected không gửi lại. Admin approve hoàn kho và tính tiền hoàn như trước. Form refund chỉ nhận khi approved và payment success, đơn returned; ghi snapshot ngân hàng + refund_transferred_at, đổi yêu cầu completed và payment refunded trong cùng transaction. Đây là **hoàn tiền mô phỏng**, không chuyển tiền qua SePay. Không hoàn phí ship, không cộng kho thêm lần nữa. `saveAsDefault=true` lưu/cập nhật tài khoản ngân hàng và chọn mặc định. Gửi lại cùng ba trường ngân hàng sau khi hoàn tất trả kết quả cũ; đổi thông tin trả 409, không thực hiện lại tùy chọn lưu ngân hàng.

**Lịch sử giao dịch.** `kind=payment` lấy payments (kể cả pending/failed/expired/refunded); `kind=refund` lấy return_requests approved/completed, amount là refund_amount. Bản ghi payment giữ nguyên số tiền thanh toán ban đầu, bản ghi refund là số tiền hoàn không gồm ship; không cộng hai loại này làm doanh thu. `at` là paidAt/createdAt với payment, refundTransferredAt/reviewedAt/createdAt với refund. Không cần bảng giao dịch riêng.

**Triển khai.** Không thêm thư viện, biến môi trường hoặc migration. Dùng schema và bốn bucket Storage hiện có. Đã sửa cách đọc kết quả UPDATE RETURNING ở Admin Returns/Orders để hoàn kho đúng và chặn ghi lịch sử khi cập nhật không tác động dòng nào. Webhook SePay vẫn chưa triển khai; thanh toán lại và các worker S07/S08/S09 đã có từ 03/12/2026 (mục 5.8).

### 5.20 Tiến độ backend và phần còn lại

Tình trạng rà theo controller/module hiện có ngày 03/12/2026. Chi tiết route, request/response và lỗi nằm trong các mục phía trên và Swagger (`/docs`).

| Nhóm | Tiến độ hiện tại | API / dữ liệu chính |
|---|---|---|
| Hệ thống, Auth, User/Admin auth | Hoàn tất | Health/settings; đăng ký, OTP, login/refresh/logout, hồ sơ auth và cổng Admin — mục 5.1–5.4 |
| Catalog công khai | Hoàn tất | 18 GET cho home/search suggestions, gợi ý sách, review toàn shop, sách, danh mục, tác giả, NXB — mục 5.6 |
| Catalog Admin | Hoàn tất | CRUD sách, danh mục, tác giả, NXB, lookups và upload ảnh sách — mục 5.9–5.10 |
| Cart | Hoàn tất | 7 API giỏ Guest/Member, merge, promo — mục 5.7 |
| Checkout & Order | Hoàn tất phần tạo/tra cứu đơn | 5 route: payment methods, quote, place order, confirmation, guest tracking — mục 5.8. Tạo QR và thời hạn QR đã có; đã có thanh toán lại, thanh toán giả lập và job hủy đơn hết hạn (S07); chưa có webhook |
| Member | Hoàn tất 30 API | Hồ sơ/địa chỉ/ngân hàng, đơn, favorites, review, complaints, returns/refund, transactions và upload — mục 5.19 |
| Admin nghiệp vụ | Hoàn tất | Orders/customers, review moderation, inventory/import, coupons, reports, complaints/returns, audit/settings, dashboard/search — mục 5.9–5.17 |
| Blog, Content | Hoàn tất 32 endpoint | Blog public/Admin, trang tĩnh, contact, newsletter, saved articles và hộp thư Member — mục 5.18. Reply contact chỉ hiện trong hệ thống, không gửi email |

**Trường dữ liệu cần tra theo API:** Member review nhận `rating` (1–5), `title?`, `content?`, `imageUrls?` (tối đa 5); trả `id`, `bookId`, `rating`, `title`, `content`, `imageUrls`, `isVerifiedPurchase`, `status`, `createdAt`. Bài blog nhận `title`, `slug`, `content` và tùy chọn `excerpt`, `coverImageUrl`, `topic`, `tags`, `status`, `isFeatured`. Trang tĩnh nhận `slug`, `title`, `content`; contact nhận `name`, `email`, `phone?`, `subject`, `message`; newsletter nhận `email` và trả token hủy. DTO/giới hạn đầy đủ được khai báo trong Swagger và phần route tương ứng.

**Còn phải làm hoặc chốt:**

- Webhook SePay: xác minh chữ ký, ghi nhận sự kiện idempotent và cập nhật payment/order theo đặc tả mục 3.2 của `dbV2.md`.
- Thông báo trong ứng dụng cho thành viên, wishlist mở rộng, 2FA/Google Login, đọc thử và book requests không thuộc phạm vi hiện tại.

## 6. Schemas dùng chung

```ts
interface UserProfile {
  id: string;                     // uuid
  email: string;
  fullName: string;               // ≤ 100 ký tự
  phone: string | null;           // ≤ 15
  avatarUrl: string | null;
  birthDate: string | null;       // YYYY-MM-DD
  role: 'user' | 'admin';
  status: 'unverified' | 'active' | 'locked';
  emailVerifiedAt: string | null; // ISO 8601 UTC
  createdAt: string;              // ISO 8601 UTC
}

interface AdminUserRow extends UserProfile {
  lastLoginAt: string | null;     // ISO 8601 UTC
}
```

Ví dụ `<UserProfile>`:

```json
{
  "id": "3f2b9c1e-7a41-4d8e-9b6a-0c5d2e8f1a37",
  "email": "user@example.com",
  "fullName": "Nguyễn Văn A",
  "phone": null,
  "avatarUrl": null,
  "birthDate": null,
  "role": "user",
  "status": "active",
  "emailVerifiedAt": "2026-10-25T03:00:00.000Z",
  "createdAt": "2026-10-25T03:00:00.000Z"
}
```

---

## 7. Bảng mã lỗi `error.code`

Mỗi API có đầy đủ mã lỗi riêng trong Swagger (`/docs`, mục Responses).

| `code` | HTTP | Khi nào |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Dữ liệu sai; `details[{ field, message }]` nêu từng field |
| `INVALID_OTP` | 422 | OTP sai, hoặc tài khoản không ở trạng thái cần OTP |
| `OTP_EXPIRED` | 422 | OTP hết hạn (10 phút) hoặc chưa từng được gửi |
| `OTP_ATTEMPTS_EXCEEDED` | 422 | Nhập sai OTP quá 5 lần — mã bị hủy, yêu cầu mã mới |
| `BAD_REQUEST` | 400 | Yêu cầu hỏng (ví dụ JSON sai cú pháp) |
| `UNAUTHORIZED` | 401 | Thiếu / sai / hết hạn / bị thu hồi access token |
| `INVALID_CREDENTIALS` | 401 | Sai email hoặc mật khẩu khi đăng nhập |
| `INVALID_REFRESH_TOKEN` | 401 | Refresh token thiếu, sai, hết hạn, đã dùng, bị thu hồi, hoặc tài khoản không còn hợp lệ |
| `FORBIDDEN` | 403 | Không đủ quyền (cần admin) |
| `ADMIN_ONLY` | 403 | Tài khoản không phải admin đăng nhập cổng admin |
| `CUSTOMER_ONLY` | 403 | Tài khoản admin đăng nhập cổng khách |
| `EMAIL_NOT_VERIFIED` | 403 | Chưa xác thực email (đã gửi OTP) |
| `ACCOUNT_LOCKED` | 403 | Tài khoản bị admin khóa |
| `NOT_FOUND` | 404 | Không tìm thấy (kể cả route không tồn tại) |
| `CONFLICT` | 409 | Trùng dữ liệu (email đã đăng ký) |
| `PAYLOAD_TOO_LARGE` | 413 | File upload vượt 10MB |
| `TOO_MANY_REQUESTS` | 429 | Vượt giới hạn: throttle chung 100 request/phút/IP, gửi OTP quá nhanh (60 giây / 5 lần mỗi giờ), đăng nhập sai 5 lần (khóa 15 phút) |
| `INTERNAL_ERROR` | 500 | Lỗi hệ thống |
