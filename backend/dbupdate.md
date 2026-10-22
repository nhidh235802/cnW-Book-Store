# Tài liệu Cập nhật Database: Phiên bản 2 (dbupdate.md)

> **Dành cho:** Toàn bộ thành viên trong team Backend & Database  
> **Ngày cập nhật:** 22/10/2026  
> **Tài liệu tham chiếu:** [dbV2.md](dbV2.md) (Toàn bộ kiến trúc và schema V2) và thư mục [`supabase/migrations/`](supabase/migrations/)  
> **Lưu ý quan trọng về Migration:** Vì dự án **chưa từng chạy migration nào lên database thật/production**, toàn bộ thiết kế V2 đã được **chuẩn hóa trực tiếp vào 7 file migration gốc (`001` – `007`)**. Khi chạy `supabase db push` lần đầu, database sẽ được tạo sạch sẽ 100% chuẩn V2 mà không cần qua bất kỳ file vá (patch/ALTER) trung gian nào. File [dbtest.md](dbtest.md) vẫn được giữ nguyên để đối chiếu lịch sử thiết kế ban đầu.

---

## 1. Lý do và Bối cảnh Cập nhật (V1 ➔ V2)

Sau khi rà soát nghiệp vụ và tham vấn chuyên gia dữ liệu, nhóm quyết định đơn giản hóa nghiệp vụ dòng tiền nhằm giảm thiểu rủi ro bảo mật, giảm độ phức tạp vận hành mà vẫn đảm bảo trải nghiệm khách hàng tối ưu:

1. **Bỏ tính năng Ví nội bộ (Virtual Wallet):**  
   Quản lý ví ảo đòi hỏi sổ cái kế toán phức tạp, xác thực 2 lớp khi rút/nạp tiền, và tiềm ẩn rủi ro tranh chấp. Hệ thống chuyển sang thanh toán trực tiếp qua ngân hàng.
2. **Tích hợp Chuyển khoản Ngân hàng (Internet Banking QR qua Sepay):**  
   Khách chọn thanh toán trước sẽ nhận mã QR VietQR tự động sinh kèm nội dung chuyển khoản định danh (`transfer_ref`). Sepay sẽ bắn webhook khi tài khoản ngân hàng nhận tiền.
3. **Cơ chế Tự động Hủy đơn sau 10 phút (Auto-Cancel via BullMQ):**  
   Đơn hàng thanh toán QR giữ tồn kho (`stock`) trong 10 phút. Nếu quá hạn chưa nhận được webhook, worker tự động hủy đơn, hoàn lại tồn kho và đánh dấu giao dịch hết hạn (`expired`).
4. **Không cho phép Hủy đơn Thủ công:**  
   Người dùng và admin không hủy đơn sau khi đã xác nhận. Trạng thái `cancelled` **chỉ sinh ra từ hệ sinh thái tự động** khi đơn QR hết hạn. Nếu khách đổi ý sau khi nhận hàng, sử dụng luồng **Trả hàng - Hoàn tiền**.
5. **Hoàn tiền Thủ công qua Tài khoản Ngân hàng:**  
   Khi khách yêu cầu trả hàng và được admin duyệt, tiền sẽ được hoàn bằng chuyển khoản ngân hàng thủ công (không hoàn phí ship). Form trả hàng bổ sung các trường thông tin tài khoản ngân hàng của khách.
6. **Xác định rõ thời điểm tính `sold_count`:**  
   Chỉ tăng số lượt bán sách khi đơn hàng chuyển sang trạng thái `delivered` (đã giao thành công). Không giảm `sold_count` khi có yêu cầu trả hàng.

---

## 2. Luồng Trạng thái Đơn hàng & Thanh toán Chuẩn V2

### 2.1. Luồng trạng thái đơn hàng (`orders.status`)

```
1. Với đơn COD (Thanh toán khi nhận hàng):
   pending_confirmation (chờ shop duyệt) 
     ➔ confirmed (đã duyệt, chuẩn bị hàng) 
       ➔ shipping (đang giao) 
         ➔ delivered (đã giao, tăng sold_count) 
           ➔ completed (hoàn tất)
           [Nếu trả hàng hợp lệ trong 7 ngày] ➔ returned

2. Với đơn Banking (Thanh toán qua QR Sepay):
   pending_payment (chờ thanh toán, giữ kho 10 phút)
     ├─ [Nhận webhook Sepay thành công] ➔ confirmed ➔ shipping ➔ delivered ➔ completed (hoặc returned)
     └─ [Sau 10 phút không thanh toán]   ➔ cancelled (Worker tự hủy, nhả kho)
```

### 2.2. Luồng trạng thái thanh toán (`payments.status`)

| Trạng thái | Ý nghĩa | Áp dụng cho |
|---|---|---|
| `pending` | Đang chờ thanh toán | Đơn banking: đang chờ quét QR; Đơn COD: chờ thu tiền lúc giao hàng |
| `success` | Thanh toán thành công | Khi nhận webhook Sepay thành công hoặc khi shipper đã thu COD |
| `expired` | Hết hạn 10 phút | Khi worker tự động hủy đơn banking do khách không thanh toán |
| `failed` | Giao dịch lỗi/thất bại | Dự phòng cho lỗi cổng thanh toán / gateway |
| `refunded` | Đã hoàn tiền chuyển khoản | Admin đã chuyển khoản hoàn tiền thủ công cho đơn trả hàng |

---

## 3. Tổng hợp Chi tiết Thay đổi trong Schema V2

### 3.1. Các phần đã loại bỏ hoàn toàn (Không tạo trong database)
- **Bảng `wallets` & `wallet_transactions`**: Đã loại bỏ hoàn toàn.
- **Trigger `trg_users_create_wallet`** & Hàm tạo ví tự động `create_wallet_for_user()`: Đã loại bỏ.
- **Enum `wallet_tx_type`**: Đã loại bỏ.
- **Cột trong bảng `orders`**: Bỏ `cancelled_by` và `cancel_reason` (do không còn hủy thủ công).
- **Cấu hình ví trong `system_settings`**: Bỏ `topup_min` và `topup_max`.

### 3.2. Cập nhật các Enum
1. **`order_status`**: Thêm `pending_payment` và `confirmed`.  
   Giá trị đầy đủ: `('pending_payment', 'pending_confirmation', 'confirmed', 'shipping', 'delivered', 'completed', 'cancelled', 'returned')`
2. **`payment_method`**: Bỏ `wallet`, chỉ còn `('cod', 'banking')`.
3. **`payment_status`**: Bỏ `refunded_to_wallet`, chuẩn hóa thành `('pending', 'success', 'failed', 'expired', 'refunded')`.

### 3.3. Các Bảng được Bổ sung Cột & Ràng buộc

#### 1. Bảng `payments` (Tích hợp Sepay & VietQR)
- `transfer_ref varchar(50) unique`: Nội dung chuyển khoản định danh (khớp webhook Sepay, mã đơn).
- `qr_code_url text`: Link ảnh mã QR VietQR tạo tự động.
- `expires_at timestamptz`: Thời điểm hết hạn thanh toán (tạo đơn + 10 phút).
- `webhook_received_at timestamptz`: Thời điểm nhận callback từ Sepay.
- `gateway_transaction_id varchar(100)`: Mã giao dịch phía Sepay gửi về.

#### 2. Bảng `return_requests` (Hoàn tiền Ngân hàng Thủ công)
- `bank_name varchar(100)`: Tên ngân hàng nhận hoàn tiền (VCB, TCB, MB, ACB...).
- `bank_account_number varchar(30)`: Số tài khoản ngân hàng của khách.
- `bank_account_name varchar(100)`: Tên chủ tài khoản nhận hoàn tiền.
- `refund_transferred_at timestamptz`: Thời điểm Admin thực hiện chuyển khoản hoàn tiền.
- `refund_transfer_note text`: Mã giao dịch ngân hàng hoặc ghi chú đối soát của admin.

#### 3. Bổ sung Chỉ mục & Ràng buộc toàn vẹn
- **`idx_cart_items_cart`**: Index trên `cart_items(cart_id)` giúp tối ưu tốc độ đọc giỏ hàng.
- **Ràng buộc `orders`**: `CHECK (discount_amount <= subtotal)` đảm bảo giảm giá không vượt quá tiền hàng.
- **Ràng buộc `return_request_items`**: `UNIQUE (return_request_id, order_item_id)` tránh duplicate món hàng trong 1 phiếu trả.

---

## 4. Danh mục 7 File Migration V2 Sạch sẽ Trong Thư mục `supabase/migrations/`

Các file migration đã được cập nhật trực tiếp để chạy từ đầu:

| STT | File Migration | Nội dung chính |
|---|---|---|
| 1 | `20261018100001_init_extensions_enums.sql` | Khởi tạo extension (`citext`, `pg_trgm`, `unaccent`), hàm `f_unaccent`, `set_updated_at`, sequences và toàn bộ Enums chuẩn V2. |
| 2 | `20261018100002_users.sql` | Bảng `users`, `addresses`, `saved_payment_methods` (đã bỏ bảng và trigger ví). |
| 3 | `20261018100003_catalog_inventory.sql` | Bảng danh mục, tác giả, nhà xuất bản, `books` (có `sold_count`, `stock`), ảnh sách, yêu thích, nhập kho và biến động kho. |
| 4 | `20261018100004_cart_orders_payments.sql` | Bảng giỏ hàng, coupons, `orders` (bỏ cột hủy thủ công, check discount), `order_items`, `payments` (có cột Sepay), `return_requests` (có cột ngân hàng). |
| 5 | `20261018100005_reviews_complaints.sql` | Bảng đánh giá sách (kèm trigger cập nhật sao tự động) và khiếu nại. |
| 6 | `20261018100006_system_triggers_rls.sql` | Bảng nhật ký audit, cấu hình hệ thống, trigger tự động `updated_at`, kích hoạt RLS. |
| 7 | `20261018100007_seed_system_settings.sql` | Nạp cấu hình hệ thống mặc định (`return_window_days`: 7, `shipping_fee`: 30000, `low_stock_threshold`: 5). |

---

## 5. Hướng dẫn Triển khai & Kiểm thử dành cho Devs

### 5.1. Chạy Migration lần đầu lên Supabase
Tại thư mục `backend/`, thực hiện:

```powershell
# Xem danh sách các migration sẵn sàng chạy
npx supabase migration list

# Đẩy toàn bộ 7 migration V2 lên database Supabase
npx supabase db push
```

### 5.2. Các việc cần chú ý ở Tầng Service (NestJS Backend)
1. **BullMQ Delayed Job (10 phút):**  
   Khi đơn hàng có `payment_method = 'banking'`, schedule 1 job BullMQ có `delay: 10 * 60 * 1000` (10 phút).  
   Khi job thực thi: Kiểm tra đơn hàng nếu vẫn là `pending_payment` thì:
   - Cập nhật `orders.status = 'cancelled'`.
   - Cập nhật `payments.status = 'expired'`.
   - Cộng lại `stock` sách vào kho và ghi `stock_movements (type = 'cancel_release')`.
   - Hoàn lại coupon (nếu có dùng).
2. **Sepay Webhook Handler:**  
   - Kiểm tra mã `transfer_ref` trong nội dung chuyển khoản để tìm `order_id`.
   - Kiểm tra số tiền chuyển khớp với `orders.total_amount`.
   - Cập nhật `orders.status = 'confirmed'`, `payments.status = 'success'`, lưu `gateway_transaction_id`.
3. **Cập nhật `sold_count`:**  
   - Đặt listener hoặc cập nhật trực tiếp tại hàm admin chuyển đơn sang `delivered`:  
     `UPDATE books SET sold_count = sold_count + ? WHERE id = ?`.
