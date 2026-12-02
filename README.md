# 📚 CNW Book Store

Website bán sách trực tuyến gồm trang mua sắm cho khách, trang quản trị và REST API.

## Tính năng chính

**Khách hàng**
- Tìm, lọc và sắp xếp sách; duyệt theo danh mục và tác giả; xem đánh giá kèm ảnh
- Giỏ hàng cho cả khách vãng lai và thành viên, mã giảm giá cho thành viên
- Đặt hàng COD hoặc chuyển khoản QR (khách vãng lai chỉ chuyển khoản); tra cứu đơn bằng mã đơn và email
- Đăng ký xác thực email bằng OTP, quên mật khẩu
- Tài khoản: đơn hàng, sổ địa chỉ, tài khoản ngân hàng, danh sách yêu thích, hồ sơ
- Blog, liên hệ, đăng ký nhận tin

**Quản trị (`/admin`)**
- Dashboard và báo cáo doanh thu, đơn hàng, sách bán chạy
- Quản lý sách, danh mục, tác giả; điều chỉnh tồn kho
- Xử lý đơn hàng, xem khách hàng, duyệt đánh giá
- Quản lý mã khuyến mãi, cấu hình cửa hàng
- Tìm nhanh sách, đơn hàng, khách hàng

> Chuyển khoản QR chưa tự động xác nhận thanh toán: đơn vẫn ở trạng thái chờ thanh toán.

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Backend | NestJS 12, TypeScript, TypeORM, class-validator, Swagger |
| Cơ sở dữ liệu và lưu trữ | PostgreSQL và Storage của Supabase |
| Cache và hàng đợi | Redis, BullMQ |
| Xác thực, email, ảnh | JWT, argon2, Nodemailer, Sharp |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4; trang quản trị là SPA dùng React Router 7 |
| Kiểm thử | Vitest |

## Cách chạy

### Cần có
- Node.js 22.12 trở lên
- Docker (để chạy Redis), hoặc một Redis cloud
- Một project [Supabase](https://supabase.com)
- Một tài khoản Gmail có App Password (để gửi OTP và email thông báo)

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
| `MAIL_HOST`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | `MAIL_PASS` là App Password |

Để đặt hàng bằng chuyển khoản, thêm `SEPAY_BANK` và `SEPAY_ACCOUNT` (chưa có trong `.env.example`).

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
