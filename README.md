# 📚 CNW Book Store

Website bán sách trực tuyến gồm trang mua sắm cho khách, trang quản trị và REST API.

## Tính năng chính

**Khách hàng**
- Tìm (có gợi ý khi gõ), lọc theo danh mục, tác giả, nhà xuất bản, giá, sao và sắp xếp sách; mục **Recommended for you** ở trang chủ và trang sách
- Xem và viết đánh giá kèm ảnh; trang đánh giá toàn shop (`/reviews`)
- Giỏ hàng cho cả khách vãng lai và thành viên, mã giảm giá cho thành viên
- Đặt hàng COD hoặc chuyển khoản QR (khách vãng lai chỉ chuyển khoản); tra cứu đơn bằng mã đơn và email
- Đăng ký xác thực email bằng OTP, quên mật khẩu
- Tài khoản: đơn hàng (xác nhận đã nhận, yêu cầu trả hàng, nhận hoàn tiền mô phỏng), lịch sử giao dịch, khiếu nại, đánh giá của tôi, tin nhắn đã gửi, bài viết đã lưu, sổ địa chỉ, tài khoản ngân hàng, yêu thích, hồ sơ và ảnh đại diện
- Blog, liên hệ, đăng ký nhận tin

**Quản trị (`/admin`)**
- Dashboard và báo cáo (chọn khoảng ngày, gộp theo ngày/tuần/tháng, xuất CSV)
- Quản lý sách (kèm bộ ảnh), danh mục, tác giả, nhà xuất bản
- Tồn kho: điều chỉnh, phiếu nhập, lịch sử biến động
- Xử lý đơn hàng (in phiếu giao), yêu cầu trả hàng, khiếu nại, tin liên hệ
- Quản lý khách hàng (sửa, khóa/mở khóa), duyệt đánh giá, mã khuyến mãi, blog
- Nhật ký hoạt động, cấu hình cửa hàng, tìm nhanh, chuông việc chờ xử lý

**Tích hợp thanh toán**
- Chuyển khoản QR qua SePay; webhook xác nhận tiền vào tự động, có chống xử lý giao dịch gửi lặp.
- Trang FAQ, Privacy, Terms mới là trang giữ chỗ. Hủy đăng ký nhận tin chưa có trang.

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Backend | NestJS 12, TypeScript, TypeORM, class-validator, Swagger |
| Cơ sở dữ liệu và lưu trữ | PostgreSQL và Storage của Supabase |
| Cache và hàng đợi | Redis, BullMQ |
| Xác thực, email, ảnh | JWT, argon2, Brevo transactional email API, Sharp |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4; trang quản trị là SPA dùng React Router 7 |
| Kiểm thử | Vitest |

## Cách chạy

### Cần có
- Node.js 22.12 trở lên
- Docker (để chạy Redis), hoặc một Redis cloud
- Một project [Supabase](https://supabase.com)
- Tài khoản Brevo đã bật transactional email và có sender đã xác minh

### 1. Chuẩn bị Supabase
1. Trong **SQL Editor**, chạy lần lượt các file trong [backend/supabase/migrations](backend/supabase/migrations) theo thứ tự tên file.
2. (Tùy chọn) Chạy [seed_bookshop.sql](backend/supabase/data/seed_bookshop.sql) để có sách mẫu.
3. Trong **Storage**, tạo các bucket: `books`, `avatars`, `reviews` (public) và `support-evidence` (private).

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env      # rồi điền giá trị, xem bên dưới
docker compose up -d      # Redis
npm run start:dev
```

Các biến bắt buộc trong `backend/.env`:

| Biến | Ghi chú |
|---|---|
| `DATABASE_URL` | Transaction pooler của Supabase (cổng 6543) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Lấy trong Project Settings |
| `REDIS_URL` | Mặc định `redis://localhost:6379` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Tạo bằng `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | API key Brevo và sender email đã đăng ký/xác minh trong Brevo |

Để đặt hàng bằng chuyển khoản QR, điền `SEPAY_BANK` và `SEPAY_ACCOUNT`. Để tự động xác nhận chuyển khoản, điền thêm `SEPAY_WEBHOOK_API_KEY`, sau đó tạo webhook SePay với:

- URL: `https://<domain-backend>/api/v1/webhooks/sepay`
- Phương thức xác thực: **API Key**, cùng giá trị với `SEPAY_WEBHOOK_API_KEY`
- Sự kiện: **Có tiền vào**; định dạng JSON

Nội dung chuyển khoản cần có mã đơn `DH...` trong trường `code`, `content` hoặc `description`. Với VietinBank, QR tự thêm `SEVQR` trước mã đơn theo quy tắc của ngân hàng. Webhook chỉ áp dụng được với tài khoản/nguồn giao dịch mà SePay hỗ trợ gửi webhook; tài khoản chỉ dùng QR tĩnh NAPAS có thể không phát webhook. Nếu chỉ muốn thử giao diện nội bộ, đặt `PAYMENTS_SIMULATOR=true`; không bật simulator khi dùng webhook SePay.

Tự hủy đơn hết hạn, hoàn kho đơn khách không nhận và tự hoàn tất đơn đã giao: đặt `ORDER_JOBS_ENABLED=true` (mặc định tắt). Job tác động lên **mọi đơn** trong database đang kết nối, kể cả đơn cũ đã quá hạn (đơn cũ không gửi email). Với database Supabase dùng chung, hãy thống nhất trong nhóm trước khi bật.

API chạy tại `http://localhost:5000/api/v1`, tài liệu Swagger tại `http://localhost:5000/docs`.

### 3. Frontend

Mở terminal thứ hai:

```bash
cd frontend/bookstore
npm install
cp .env.example .env      # đặt API_URL=http://localhost:5000/api/v1
npm run dev
```

- Trang mua sắm: `http://localhost:3000`
- Trang quản trị: `http://localhost:3000/admin`

### 4. Tạo tài khoản admin đầu tiên

Đăng ký một tài khoản trên trang mua sắm, xác thực OTP, rồi chạy trong SQL Editor:

```sql
update users set role = 'admin' where email = 'email-cua-ban';
```
