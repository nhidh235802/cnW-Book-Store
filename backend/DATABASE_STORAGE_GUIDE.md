# Hướng Dẫn Kỹ Thuật: Kết Nối Database & Quy Chuẩn Supabase Storage

> **Dành cho:** Toàn bộ thành viên Team Backend & Frontend  
> **Dự án:** CNW Book Store  
> **Cập nhật:** 25/10/2026  
> **Tài liệu liên quan:** [dbupdate.md](dbupdate.md), [dbV2.md](dbV2.md)

---

## 1. Tổng quan Kiến trúc Hệ thống

Hệ thống hoạt động theo mô hình **3-Tier kiến trúc bảo mật**:

```
[ Frontend: Next.js (Port 3000) / Vite Admin (Port 5173) ]
                           │
                    (Gọi REST API / JWT)
                           ▼
               [ Backend: NestJS (Port 5000) ]
                           │
             (Bypass RLS / Secret Admin Key)
                           ▼
          [ Supabase: PostgreSQL & Storage ]
```

### Nguyên tắc bất di bất dịch:
1. **Frontend không bao giờ kết nối trực tiếp đến Supabase**.
2. Toàn bộ bảng CSDL đã được bật **Row Level Security (RLS)** và không cấp policy cho `anon key`.
3. Mọi truy vấn dữ liệu, thao tác nghiệp vụ và upload tệp tin đều phải đi qua **NestJS Backend**.

---

## 2. Lưu ý về Kết nối Database (PostgreSQL)

Trong file [.env](.env) có 2 chuỗi kết nối riêng biệt cho 2 mục đích:

### 2.1. `DATABASE_URL` (Port 6543 - Transaction Pooler)
* **Mục đích:** Dùng cho **toàn bộ mã nguồn nghiệp vụ NestJS** khi ứng dụng chạy (CRUD, TypeORM, Prisma, Drizzle).
* **Cơ chế:** Kết nối qua PgBouncer/Supavisor Transaction Mode (`?pgbouncer=true`).
* **Lý do sử dụng:** Gói Supabase miễn phí giới hạn số lượng kết nối trực tiếp (Direct Connection) rất thấp (~60 connections). Transaction pooler giúp ứng dụng xử lý hàng nghìn request đồng thời mà không bị lỗi `Too many clients already`.

### 2.2. `DIRECT_URL` (Port 5432 - Session Pooler)
* **Mục đích:** Chỉ dùng khi **chạy Migration** (DDL như `CREATE TABLE`, `ALTER TABLE`, `CREATE TRIGGER`) hoặc dùng phần mềm quản trị CSDL (DBeaver, TablePlus, pgAdmin).
* **Lưu ý:** Không dùng chuỗi này cho API runtime của backend.

### 2.3. Transaction & Khóa dữ liệu trong Code
* Đơn hàng Banking thanh toán QR giữ tồn kho sách trong **10 phút**. Nếu quá hạn, Worker (BullMQ) tự động nhả kho.
* Cột `sold_count` của sách **chỉ được tăng** khi đơn hàng chuyển sang trạng thái `delivered` (Giao thành công).

---

## 3. Cấu hình & Quy chuẩn Sử dụng Supabase Storage

Hệ thống đã khởi tạo sẵn **4 Buckets** trên Supabase:

| Bucket ID | Quyền truy cập | Giới hạn file | Định dạng cho phép | Loại ảnh lưu trữ |
| :--- | :---: | :---: | :--- | :--- |
| **`books`** | **Public** | `5 MB` | `jpeg, png, webp` | Ảnh bìa sách (`cover_url`), ảnh đọc thử (`book_images`), ảnh tác giả |
| **`avatars`** | **Public** | `2 MB` | `jpeg, png, webp` | Ảnh đại diện người dùng (`users.avatar_url`) |
| **`reviews`** | **Public** | `5 MB` | `jpeg, png, webp` | Ảnh khách chụp khi đánh giá sách (`reviews.image_urls`) |
| **`support-evidence`** | **Private** | `10 MB` | `jpeg, png, webp` | Ảnh bằng chứng khiếu nại (`complaints`) & đổi trả (`order_returns`) |

---

## 4. Quy chuẩn Đặt tên Thư mục & Tệp tin (Folder & File Naming)

Tuyệt đối **không** dùng tên file gốc do người dùng tải lên (ví dụ: `ảnh chụp màn hình (1).png`) để tránh lỗi dấu tiếng Việt, trùng tên hoặc tấn công Path Traversal.

### Cấu trúc đường dẫn chuẩn:

#### A. Bucket `books` (Public)
* Bìa sách: `covers/{book_slug}-{nanoid/uuid}.webp`  
  *Ví dụ:* `covers/dac-nhan-tam-a1b2c3d4.webp`
* Ảnh xem trước / đọc thử: `previews/{book_id}/{sort_order}_{nanoid}.webp`  
  *Ví dụ:* `previews/550e8400.../1_sample.webp`
* Chân dung tác giả: `authors/{author_id}.webp`

#### B. Bucket `avatars` (Public)
* Ảnh đại diện: `{user_id}/{timestamp}.webp`  
  *Ví dụ:* `550e8400-e29b-41d4-a716-446655440000/1729814400.webp`

#### C. Bucket `reviews` (Public)
* Ảnh đánh giá sách: `{review_id}/{index}_{nanoid}.webp`  
  *Ví dụ:* `f47ac10b.../0_d83e12.webp`

#### D. Bucket `support-evidence` (Private)
* Ảnh đổi trả hàng: `returns/{return_id}/{index}_{nanoid}.webp`
* Ảnh khiếu nại: `complaints/{complaint_id}/{index}_{nanoid}.webp`

---

## 5. Quy tắc Lưu trữ trong Database: Public URL vs Private Path

### 5.1. Với ảnh Public (`books`, `avatars`, `reviews`)
* **Cách lưu DB:** Lưu **Full URL trực tiếp** vào database.
* **Định dạng URL:**  
  `https://wvbrulflakgvlpsmdupe.supabase.co/storage/v1/object/public/{bucket_name}/{file_path}`
* **Frontend:** Nhận URL và nhét trực tiếp vào thẻ `<img src={url} />`.

### 5.2. Với ảnh Private (`support-evidence`)
* **Lý do:** Ảnh khiếu nại, trả hàng chứa hóa đơn, địa chỉ nhà, SĐT, thông tin nhạy cảm. Không thể công khai ra ngoài.
* **Cách lưu DB:** Chỉ lưu **đường dẫn tương đối (File Path)** vào mảng `image_urls`, ví dụ:
  `["returns/6a8b.../0_evidence.webp", "returns/6a8b.../1_box.webp"]`
* **Khi Client cần xem ảnh:**
  1. Frontend gọi API lấy chi tiết khiếu nại/đơn trả.
  2. NestJS kiểm tra quyền (chỉ chủ đơn hàng hoặc Admin mới được xem).
  3. NestJS dùng Supabase SDK sinh **Signed URL** có hạn dùng ngắn (ví dụ: 30 phút - 1800 giây):
     ```typescript
     const { data } = await supabaseClient.storage
       .from('support-evidence')
       .createSignedUrl(filePath, 1800);
     return data.signedUrl;
     ```
  4. Trả Signed URL về cho Frontend hiển thị. Link sẽ tự động vô hiệu hóa sau khi hết hạn.

---

## 6. Khuyến nghị Tối ưu Xử lý Ảnh tại NestJS

1. **Validation:** Dùng `Multer` hoặc `ParseFilePipeBuilder` của NestJS để chặn file vượt quá dung lượng và sai định dạng (`image/jpeg`, `image/png`, `image/webp`).
2. **Nén ảnh tự động (Sharp):**
   * Sử dụng thư viện `sharp` trước khi upload lên Supabase:
   * Chuyển tất cả ảnh về `.webp` với chất lượng `quality: 80`.
   * Thao tác này giúp giảm **70% - 80% dung lượng lưu trữ** và tăng tốc độ tải trang đáng kể cho khách hàng.

---

## 7. Mẫu Service Upload Tối Giản trong NestJS

```typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class StorageService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY! // Dùng secret key để bypass RLS
    );
  }

  // Upload ảnh công khai (books, avatars, reviews)
  async uploadPublicImage(bucket: 'books' | 'avatars' | 'reviews', path: string, buffer: Buffer, mimeType: string): Promise<string> {
    const { error } = await this.supabase.storage
      .from(bucket)
      .upload(path, buffer, { contentType: mimeType, upsert: true });

    if (error) throw new BadRequestException(`Lỗi upload ảnh: ${error.message}`);

    const { data } = this.supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  // Tạo link tạm thời cho ảnh khiếu nại / đổi trả (Private)
  async getSignedEvidenceUrl(filePath: string, expiresInSeconds = 1800): Promise<string> {
    const { data, error } = await this.supabase.storage
      .from('support-evidence')
      .createSignedUrl(filePath, expiresInSeconds);

    if (error) throw new BadRequestException(`Lỗi tạo signed URL: ${error.message}`);
    return data.signedUrl;
  }
}
```
