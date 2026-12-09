# Book Store — Backend

NestJS 12 + TypeORM + Supabase (Postgres, Storage) + Redis (OTP, refresh token, blacklist, BullMQ) + Brevo transactional email API.

## Chạy nhanh

```powershell
npm install
docker compose up -d      # Redis
npm run start:dev         # http://localhost:5000/api/v1  |  Swagger: http://localhost:5000/docs
```

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/API.md](docs/API.md) | Convention API, hướng dẫn test nhanh bằng Swagger, danh sách endpoint chi tiết, mã lỗi |
| [dbV2.md](docs/dbV2.md) | Đặc tả chức năng, nghiệp vụ, thiết kế CSDL |
| [FE_BE_CONTRACT.md](FE_BE_CONTRACT.md) | Kiểu dữ liệu FE ↔ BE |
| [DATABASE_STORAGE_GUIDE.md](docs/DATABASE_STORAGE_GUIDE.md) | Kết nối DB và quy chuẩn Supabase Storage |
| [supabase/migrations/](supabase/migrations/) | Schema (nguồn sự thật) |

## Lệnh

`npm run start:dev` · `npm test` · `npm run lint` · `npx tsc --noEmit`
