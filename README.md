# 📚 CNW Book Store - Nền Tảng Thương Mại Điện Tử Bán Sách

Hệ sinh thái ứng dụng thương mại điện tử phục vụ mua bán sách trực tuyến, bao gồm cổng thông tin khách hàng, trang quản trị (Admin Dashboard) và hệ thống Backend RESTful API tập trung.

## 🛠️ Công Nghệ Sử Dụng (Tech Stack)

| Phân hệ | Vai trò | Công nghệ chính | Cổng (Port) |
| :--- | :--- | :--- | :---: |
| **Backend** | API Server & Nghiệp vụ | **NestJS 12**, TypeScript, Supabase PostgreSQL, Supabase Storage, Multer, Sharp | `5000` |
| **Bookstore** | Trang mua sắm (Khách) | **Next.js 16** (App Router), React 19, Tailwind CSS 4, React Compiler | `3000` |
| **Admin Site** | Trang quản trị (Admin) | **Vite**, React 19, TypeScript | `5173` |
| **Database & Media** | CSDL & Lưu trữ ảnh | **Supabase** (PostgreSQL 15+, Transaction Pooler, Storage Buckets) | Cloud |

---

## 🚀 Hướng Dẫn Khởi Chạy Nhanh (Quick Start)

### 1. Backend (NestJS API)

```bash
cd backend

# Cài đặt thư viện
npm install

# Tạo file .env và cấu hình (lấy từ Google Drive nội bộ của nhóm)
# File mẫu: xem tại DATABASE_STORAGE_GUIDE.md

# Khởi chạy server ở chế độ dev
npm run start:dev
```
> Server sẽ lắng nghe tại: `http://localhost:5000`

---

### 2. Frontend Khách Hàng (Next.js Bookstore)

```bash
cd frontend/bookstore

npm install
npm run dev
```
> Truy cập website tại: `http://localhost:3000`

---

### 3. Frontend Quản Trị (Vite Admin Dashboard)

```bash
cd frontend/AdminSiteBookStore

npm install
npm run dev
```
> Truy cập trang Admin tại: `http://localhost:5173`

---

## 📖 Tài Liệu Kỹ Thuật Tham Khảo

* [DATABASE_STORAGE_GUIDE.md](backend/DATABASE_STORAGE_GUIDE.md): Hướng dẫn kết nối Database, RLS, phân quyền 4 Buckets Supabase Storage và code mẫu NestJS.
* [dbupdate.md](backend/dbupdate.md): Toàn bộ nghiệp vụ V2, luồng đơn hàng, thanh toán VietQR và trạng thái đơn.
* [STRUCTURE.md](frontend/STRUCTURE.md): Chi tiết cấu trúc 2 ứng dụng Frontend.
