# Đặc tả hệ thống Nhà sách trực tuyến

Phiên bản 4.0 (V2). Gồm đặc tả chức năng, quy tắc nghiệp vụ và thiết kế CSDL PostgreSQL (Supabase). Schema được quản lý bằng migration trong [supabase/migrations/](supabase/migrations/) (mục 7).

> **Lưu ý:** Đây là bản cập nhật từ V1 (`dbtest.md`). Xem `dbupdate.md` để biết danh sách thay đổi cụ thể so với V1.

## 1. Phạm vi và vai trò

Hệ thống có 3 vai trò. Các mục đã loại khỏi phạm vi: 2FA, nhập/xuất hàng loạt, quản lý banner/cấu hình qua giao diện, API vận chuyển thật, sao lưu, đa ngôn ngữ, PWA, đọc thử, đặt trước, trạng thái sách nháp/sắp về, **ví tiền ảo**, **hủy đơn thủ công**.

| Vai trò | Mô tả | Quyền chính |
|---|---|---|
| Khách (Guest) | Chưa đăng nhập | Xem danh sách, tìm kiếm, xem chi tiết, đọc review, giỏ hàng tạm, đăng ký, đăng nhập |
| Thành viên (Member) | Đã đăng nhập, kế thừa quyền Guest | Đặt hàng, thanh toán (COD hoặc banking QR), viết review, theo dõi đơn, yêu cầu trả hàng, yêu thích, sổ địa chỉ, hồ sơ, khiếu nại |
| Quản lý (Admin) | Quản lý nhà sách | Kho, mã giảm giá, đơn hàng, duyệt review, duyệt trả hàng, khiếu nại, báo cáo, nhật ký hoạt động |

Ưu tiên: **P1** = bắt buộc cho bản chạy được (MVP); **P2** = làm sau khi P1 ổn định. Mã chức năng: G (Guest), M (Member), A (Admin), S (hệ thống tự động). Mã không đánh số lại để giữ tham chiếu, nên có số bị khuyết (G03, M05, M07, M10, M17, A10, S02, S03, S06).

## 2. Đặc tả chức năng

### 2.1 Khách (Guest)

| Mã | Chức năng | Điều kiện | Input | Output | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|---|---|---|
| G01 | Tìm kiếm và xem danh sách | Không | Từ khóa (≥ 2 ký tự); lọc: thể loại, tác giả, NXB, khoảng giá, số sao, còn hàng; sắp xếp; trang | Danh sách sách phân trang + gợi ý tự hoàn thành | Tìm theo tên, tác giả, NXB, không phân biệt dấu. Thẻ sách hiển thị bìa, tên, tác giả, giá, giá gốc, sao, số lượt yêu thích, nhãn Còn hàng/Hết hàng. Trạng thái lọc nằm trên URL | P1 |
| G02 | Xem chi tiết sản phẩm | Sách ở trạng thái hiển thị | slug | Ảnh, mô tả, thông số, giá, tồn kho, điểm sao, review, số lượt yêu thích, cờ đã yêu thích (khi đăng nhập), sách tương tự | Nút Thêm vào giỏ (khi còn hàng) và nút tim (khách chưa đăng nhập bấm thì yêu cầu đăng nhập). Tăng lượt xem (dữ liệu cho gợi ý) | P1 |
| G04 | Đọc review | Review đã duyệt | Sách (hoặc toàn shop), lọc (số sao, có ảnh, đã mua hàng), sắp xếp, trang | Tên người viết, sao, tiêu đề, nội dung, ảnh, nhãn Đã mua hàng, ngày viết | Hiển thị ở trang chi tiết sách; có trang tổng hợp review mới nhất toàn shop | P1 |
| G05 | Giỏ hàng tạm | Sách còn hàng | ID sách, số lượng | Giỏ hàng tạm | Lưu ở trình duyệt; số lượng ≤ tồn khả dụng; khi đăng nhập gộp vào giỏ trên server (cộng dồn, không vượt tồn) | P1 |
| G06 | Đăng ký | Email chưa tồn tại | Họ tên, email, mật khẩu, nhập lại mật khẩu | Tài khoản `unverified` + OTP gửi email | Mật khẩu ≥ 8 ký tự gồm chữ và số, băm argon2/bcrypt. Email đưa vào hàng đợi BullMQ | P1 |
| G07 | Xác thực email bằng OTP | Tài khoản chưa xác thực | Email, OTP 6 số | Tài khoản kích hoạt, tự đăng nhập | OTP lưu ở Redis, hết hạn sau 10 phút; sai tối đa 5 lần thì hủy mã; gửi lại cách nhau 60 giây, tối đa 5 lần/giờ; chỉ lưu OTP dạng băm | P1 |
| G08 | Đăng nhập | Tài khoản đã xác thực, không bị khóa | Email, mật khẩu | Access token JWT + refresh token (cookie HttpOnly, lưu ở Redis) | Sai 5 lần liên tiếp khóa tạm 15 phút (bộ đếm nằm ở Redis, không lưu trong CSDL); tài khoản chưa xác thực thì chuyển sang bước nhập OTP | P1 |

### 2.2 Thành viên (Member)

| Mã | Chức năng | Điều kiện | Input | Output | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|---|---|---|
| M01 | Quản lý giỏ hàng (đồng bộ) | Đã đăng nhập | ID sách, số lượng | Giỏ hàng lưu DB | Thêm/sửa/xóa; cảnh báo khi giá hoặc tồn kho thay đổi; chọn một phần sản phẩm để thanh toán | P1 |
| M02 | Áp dụng mã giảm giá | Giỏ không rỗng | Mã | Số tiền giảm, tổng mới | Kiểm tra theo luật cứng của coupon (hạn dùng, chi tiêu tối thiểu, phương thức thanh toán, giới hạn lượt); tối đa 1 mã/đơn | P1 |
| M03 | Đặt hàng | Giỏ không rỗng, đã chọn địa chỉ, tồn đủ | Địa chỉ giao (chọn từ sổ địa chỉ), phương thức thanh toán (COD hoặc banking), mã giảm giá, ghi chú, idempotency key | Đơn hàng + mã đơn | Chạy trong một transaction: trừ tồn bằng UPDATE có điều kiện, tạo đơn và chi tiết (chụp lại giá và địa chỉ), xóa `cart_items` đã chọn khỏi giỏ. Phí ship cố định lấy từ `system_settings`. COD vào thẳng `pending_confirmation`; Banking vào `pending_payment` kèm QR Sepay | P1 |
| M04 | Thanh toán | Đang đặt hàng | Phương thức: COD hoặc banking | Bản ghi `payments`; QR code nếu banking | COD: `payments` ghi `pending`, chuyển `success` khi admin xác nhận giao (thu tiền). Banking: tạo QR VietQR/Sepay với `transfer_ref = orders.code`, hết hạn sau 10 phút (`expires_at`); nhận webhook từ Sepay để xác nhận; nếu hết hạn thì BullMQ delayed job tự động hủy đơn và cộng lại stock | P1 |
| M06 | Theo dõi đơn hàng | Đơn của chính mình | Mã đơn | Chi tiết đơn + dòng thời gian trạng thái | Cập nhật khi admin đổi trạng thái (realtime hoặc tải lại định kỳ) | P1 |
| M08 | Yêu cầu trả hàng | Đơn `delivered`, trong 7 ngày | Mã đơn, các sách và số lượng, lý do, ảnh minh chứng, tên ngân hàng, số tài khoản, tên chủ tài khoản | Yêu cầu chờ duyệt | Admin duyệt thì đơn chuyển `returned`, cộng lại kho; hoàn tiền thủ công qua chuyển khoản ngân hàng (không hoàn phí ship). Số lượng trả không vượt số đã mua (xem mục 3.2) | P2 |
| M09 | Viết review | Đã đăng nhập (không bắt buộc đã mua) | Sách, sao (1–5), tiêu đề, nội dung, ảnh (tùy chọn) | Review chờ duyệt | Gộp đánh giá và cảm nhận làm một; mỗi người một review cho mỗi sách; hiển thị sau khi admin duyệt; gắn nhãn Đã mua hàng nếu có đơn `delivered`/`completed` chứa sách đó | P1 |
| M11 | Danh sách yêu thích | Đã đăng nhập | ID sách | Danh sách yêu thích; số lượt thích và cờ đã thích trên mỗi sách | Thêm/bỏ; `favorite_count` cập nhật bằng trigger | P1 |
| M12 | Quản lý hồ sơ | Đã đăng nhập | Tên, ảnh, SĐT, ngày sinh; phương thức thanh toán đã lưu (mock) | Hồ sơ cập nhật | Ảnh lưu Supabase Storage (≤ 2MB); phương thức thanh toán chỉ là dữ liệu mock; lịch sử thanh toán lấy từ `payments` | P1 |
| M18 | Quản lý sổ địa chỉ | Đã đăng nhập | Người nhận, SĐT, địa chỉ (một dòng), nhãn, cờ mặc định | Danh sách địa chỉ | Tối đa 10 địa chỉ/người, đúng một địa chỉ mặc định; đổi mặc định trong một transaction; xóa địa chỉ mặc định thì tự chọn địa chỉ còn lại gần nhất; đơn cũ không bị ảnh hưởng vì đã chụp lại | P1 |
| M13 | Đổi mật khẩu | Đã đăng nhập | Mật khẩu cũ, mật khẩu mới | Thành công; thu hồi các phiên khác | Mật khẩu mới phải khác cũ; xóa refresh token của người dùng trong Redis | P1 |
| M14 | Quên mật khẩu | Email tồn tại | Email, OTP nhận qua email, mật khẩu mới | Mật khẩu được đặt lại | Dùng cùng cơ chế OTP với G07 (Redis, mục đích `reset_password`); luôn trả thông báo trung tính | P1 |
| M15 | Gợi ý sản phẩm theo xu hướng | Không bắt buộc đăng nhập | Lịch sử xem, mua, yêu thích; xu hướng chung | Danh sách gợi ý ở trang chủ/chi tiết | Điểm = sở thích thể loại/tác giả của người dùng + độ phổ biến 30 ngày (xem, bán, yêu thích); người mới dùng bán chạy chung. Làm sau bằng code JS, chưa có bảng riêng | P2 |
| M16 | Gửi khiếu nại | Đã đăng nhập | Loại, đơn liên quan (tùy chọn), nội dung, ảnh | Phiếu khiếu nại, trạng thái Mới | Theo dõi trạng thái và phản hồi của admin trong hồ sơ; mỗi phản hồi cũng gửi email cho người dùng | P1 |

### 2.3 Quản lý (Admin)

| Mã | Chức năng | Input | Output | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|---|---|
| A01 | Quản lý kho | Sách (tên, tác giả, NXB, thể loại, giá, mô tả, ảnh, trạng thái); phiếu nhập kho; điều chỉnh tồn | Sách, tồn kho, lịch sử biến động | CRUD sách và danh mục/tác giả/NXB; slug duy nhất; xóa mềm; mọi thay đổi tồn đều ghi một dòng `stock_movements`; cảnh báo sắp hết hàng theo `low_stock_threshold`; trạng thái sách: đang bán, ẩn, ngừng kinh doanh | P1 |
| A02 | Quản lý mã giảm giá | Mã, loại giảm, giá trị, luật (chi tiêu tối thiểu, phương thức thanh toán, thời gian), giới hạn lượt | Coupon được tạo/sửa/tắt | Luật cứng, không viết biểu thức động; thống kê lượt dùng | P1 |
| A03 | Quản lý đơn hàng | Lọc theo trạng thái, ngày, mã, khách | Danh sách, chi tiết, trạng thái mới | Chỉ chuyển trạng thái theo luồng hợp lệ (mục 3); in phiếu; gửi email cho khách | P1 |
| A04 | Nhật ký hoạt động | Lọc theo người, hành động, ngày | Danh sách log | Ghi ai, làm gì, trên đối tượng nào, giá trị trước/sau, IP, thời gian; chỉ đọc | P2 |
| A05 | Duyệt review | ID review, quyết định, lý do | Review Đã duyệt / Bị từ chối | Hàng chờ duyệt; xem trước; từ chối kèm lý do gửi cho tác giả | P1 |
| A06 | Xử lý khiếu nại | ID khiếu nại, trạng thái, phản hồi | Khiếu nại cập nhật, phản hồi gửi khách | Trạng thái Mới → Đang xử lý → Đã giải quyết/Từ chối; phản hồi lưu ở `complaints.resolution_note`, gửi email qua hàng đợi (S01). Một khiếu nại chỉ có một phản hồi của admin | P1 |
| A07 | Duyệt trả hàng và hoàn tiền | ID yêu cầu, quyết định | Hoàn kho, đánh dấu chờ chuyển khoản | Admin duyệt → cộng kho → ghi nhận thông tin ngân hàng của khách → chuyển khoản thủ công ngoài hệ thống → đánh dấu `refund_transferred_at` và `payments.status = 'refunded'`. Liên kết với đơn gốc | P2 |
| A08 | Phân tích báo cáo | Khoảng ngày, kiểu nhóm | Doanh thu, số đơn theo trạng thái, top bán chạy, tồn kho, khách mới, tỷ lệ đơn banking hết hạn, mã giảm giá hiệu quả; xuất CSV | Truy vấn tổng hợp, cache vài phút bằng Redis | P1 |
| A09 | Quản lý người dùng (tối thiểu) | Từ khóa | Danh sách, khóa/mở khóa | Khóa tài khoản thì xóa phiên trong Redis; có thể bỏ nếu cần rút gọn | P2 |

### 2.4 Chức năng hệ thống tự động

| Mã | Chức năng | Kích hoạt | Mô tả | Ưu tiên |
|---|---|---|---|---|
| S01 | Gửi email bất đồng bộ | OTP, xác nhận đơn, đổi trạng thái, phản hồi khiếu nại | Hàng đợi BullMQ (Redis), thử lại khi lỗi, có giới hạn tốc độ. Email là kênh thông báo duy nhất | P1 |
| S04 | Tính lại số liệu tổng hợp | Có review/yêu thích mới | Cập nhật `rating_avg`, `rating_count`, `favorite_count`. Đã làm bằng trigger trong CSDL (mục 4.9) | P1 |
| S05 | Tính xu hướng gợi ý | Hằng ngày | Hoãn, làm sau bằng code JS (cùng M15); chưa có bảng lưu | P2 |
| S07 | Tự động hủy đơn banking hết hạn | 10 phút sau khi tạo đơn banking | BullMQ delayed job: `UPDATE orders SET status='cancelled' WHERE id=? AND status='pending_payment'`; nếu 0 rows thì skip (đã confirmed). Cộng lại stock + `stock_movements (cancel_release)` + hoàn lượt coupon + `payments.status='expired'` + `order_status_history` + email thông báo | P1 |

### 2.5 Admin theo dõi và quản lý trạng thái đơn hàng

Admin xem được mọi đơn ở mọi trạng thái và là người chuyển trạng thái theo bảng 3.1.

| Việc admin làm | Điều kiện | Kết quả |
|---|---|---|
| Theo dõi mọi đơn | Admin | Bảng đếm số đơn theo từng trạng thái; danh sách lọc theo trạng thái, ngày, mã đơn, khách, phương thức thanh toán; xem chi tiết và lịch sử đổi trạng thái |
| Xác nhận đơn COD | Đơn `pending_confirmation` | `pending_confirmation` → `confirmed` |
| Bàn giao vận chuyển | Đơn `confirmed` | `confirmed` → `shipping` |
| Xác nhận giao thành công | Đơn `shipping` | `shipping` → `delivered`; COD: `payments.status = 'success'`; `books.sold_count` tăng |
| Chốt hoàn tất | Đơn `delivered` (hoặc tự động sau 7 ngày) | `delivered` → `completed` |
| Duyệt trả hàng | Đơn `delivered`, yêu cầu trong 7 ngày | `delivered` → `returned`; cộng lại kho; chờ chuyển khoản hoàn tiền thủ công |

Hệ thống chặn mọi bước chuyển sai thứ tự. Mỗi lần chuyển ghi `order_status_history` và nhật ký admin (A04), đồng thời gửi email cho khách (S01).

## 3. Luồng đơn hàng và quy tắc nghiệp vụ

**COD:** `pending_confirmation` → `confirmed` → `shipping` → `delivered` → `completed`; nhánh `returned` từ `delivered` (trong 7 ngày, admin duyệt).

**Banking (QR Sepay):** `pending_payment` → [webhook OK] → `confirmed` → `shipping` → `delivered` → `completed`; nhánh `cancelled` từ `pending_payment` (BullMQ job sau 10 phút); nhánh `returned` từ `delivered`.

**Không có hủy thủ công.** `cancelled` chỉ xảy ra tự động khi QR banking hết hạn 10 phút.

### 3.1 Bảng chuyển trạng thái

| Trạng thái (mã) | Chuyển được sang | Ai thực hiện | Tác động kho và tiền |
|---|---|---|---|
| Chờ thanh toán (`pending_payment`) | Đã xác nhận (`confirmed`) | Hệ thống (webhook Sepay) | Stock đã trừ lúc đặt; `payments.status = 'success'`; `webhook_received_at` ghi lại |
| Chờ thanh toán (`pending_payment`) | Đã hủy (`cancelled`) | Hệ thống (BullMQ job 10 phút) | Cộng lại stock; `stock_movements (cancel_release)`; hoàn lượt coupon; `payments.status = 'expired'` |
| Chờ xác nhận (`pending_confirmation`) | Đã xác nhận (`confirmed`) | Admin | Không đổi tồn kho; COD chưa thu tiền |
| Đã xác nhận (`confirmed`) | Đang giao (`shipping`) | Admin | Bàn giao đơn vị vận chuyển |
| Đang giao (`shipping`) | Đã giao (`delivered`) | Admin | COD: `payments.status = 'success'`, `paid_at = now()`; `books.sold_count` tăng (service layer) |
| Đã giao (`delivered`) | Hoàn tất (`completed`) | Hệ thống sau 7 ngày không có yêu cầu trả, hoặc khách xác nhận, hoặc admin | Chốt doanh thu |
| Đã giao (`delivered`) | Trả hàng (`returned`) | Admin duyệt yêu cầu trong 7 ngày | Cộng lại kho; `payments.status = 'refunded'` sau khi admin chuyển khoản xong |

**Bảng map `payments.status`:**

| Sự kiện | `payments.status` |
|---|---|
| Tạo đơn banking hoặc COD | `pending` |
| Webhook Sepay xác nhận | `pending` → `success` |
| QR hết hạn 10 phút | `pending` → `expired` |
| Admin xác nhận giao COD (thu tiền) | `pending` → `success` |
| Admin duyệt trả hàng + đã chuyển khoản hoàn | `success` → `refunded` |

### 3.2 Quy tắc nghiệp vụ trọng yếu

| Quy tắc | Nội dung |
|---|---|
| Trừ tồn khi đặt | `UPDATE books SET stock = stock - q WHERE id = … AND stock >= q`, kiểm tra số dòng bị ảnh hưởng. Khóa sách theo thứ tự id tăng dần để tránh deadlock. Hủy tự động (banking hết hạn) hoặc trả hàng thì cộng lại và ghi `stock_movements` |
| Chống race condition | Mọi đổi trạng thái dùng `UPDATE … WHERE status = <trạng thái cũ>`; chỉ một bên thắng. Job auto-cancel banking: nếu 0 rows affected (webhook đã confirmed trước) thì bỏ qua. Duyệt trả hàng dùng `SELECT … FOR UPDATE` |
| Chống trùng đơn | `(user_id, idempotency_key)` duy nhất trên `orders` |
| `sold_count` | Tăng khi admin chuyển sang `delivered`. Không giảm khi trả hàng. Cập nhật bằng service layer, không trigger |
| Thanh toán banking (Sepay) | Khi đặt đơn banking: tạo `payments` với `transfer_ref = orders.code`, `expires_at = now() + 10 phút`; tạo QR VietQR; schedule BullMQ delayed job sau 10 phút. Webhook Sepay đến: xác thực chữ ký → khớp `transfer_ref` → kiểm tra `amount >= orders.total_amount` → trong transaction: `payments.status = 'success'`, `orders.status = 'confirmed'`, `webhook_received_at = now()`, `order_status_history` → gửi email. Webhook đến sau job cancel → bỏ qua (idempotent) |
| Hủy tự động banking | BullMQ delayed job sau 10 phút: `UPDATE orders SET status='cancelled' WHERE id=? AND status='pending_payment'`; nếu 0 rows skip. Nếu thành công: cộng lại stock + `stock_movements` + hoàn lượt coupon + `payments.status='expired'` + `order_status_history (actor_type='system')` + email |
| Trả hàng và hoàn tiền thủ công | Với mỗi sách trả: tổng số lượng trả (cộng cả các yêu cầu đã duyệt trước đó cùng đơn) không được vượt `order_items.quantity`; kiểm tra trong transaction. **Công thức hoàn tiền:** `per_item_discount = floor(discount_amount * line_total / subtotal)` cho mỗi item; số dư lẻ cộng vào item đầu tiên; `refund_per_item = line_total - per_item_discount`; `refund_amount = sum(refund_per_item)` — **không hoàn phí vận chuyển**. Admin chuyển khoản thủ công → đánh dấu `refund_transferred_at` → `payments.status = 'refunded'` |
| Mã giảm giá | Luật cứng: chi tiêu tối thiểu, phương thức thanh toán (có thể trống), thời gian, tổng lượt, lượt mỗi người. Tăng `used_count` bằng UPDATE có điều kiện trong cùng transaction tạo đơn. Hoàn lượt coupon khi đơn banking tự hủy (`released_at = now()`, `used_count - 1`) |
| Review | Mỗi người một review cho mỗi sách, không bắt buộc đã mua; hiển thị sau khi admin duyệt; nhãn Đã mua hàng tính lúc viết dựa trên đơn `delivered`/`completed` chứa sách đó; nhãn là snapshot |
| Yêu thích | `favorites` lưu theo người dùng; `favorite_count` cập nhật bằng trigger; API sách trả thêm cờ `is_favorited` cho người đăng nhập |
| Gợi ý | Hoãn, làm sau bằng code JS (xem M15); chưa có bảng riêng |
| Vai trò của Redis | Refresh token và phiên; OTP email (TTL 10 phút) và bộ đếm giới hạn; hàng đợi BullMQ (gửi email, delayed job auto-cancel); cache trang chủ và báo cáo |
| Việc do code backend đảm nhiệm | Giới hạn 10 địa chỉ/người; tăng `view_count` có chống nhiễu; đổi địa chỉ mặc định trong một transaction; kiểm tra luồng chuyển trạng thái hợp lệ; tính nhãn Đã mua hàng; tăng `sold_count` khi chuyển `delivered`; xác thực chữ ký webhook Sepay |

## 4. Thiết kế CSDL (PostgreSQL / Supabase)

28 bảng, chia 5 nhóm: người dùng; danh mục sách và kho; giỏ hàng và đơn hàng; nội dung và khiếu nại; hệ thống.

### 4.1 Quy ước chung

- Khóa chính: `uuid` mặc định `gen_random_uuid()`; bảng log/sự kiện dùng `bigint generated always as identity`.
- Tiền VND lưu `bigint` (không số lẻ); mọi cột tiền có ràng buộc ≥ 0 trừ khi ghi khác.
- Thời gian dùng `timestamptz` (UTC). Mọi bảng có `created_at`; bảng có thể sửa có thêm `updated_at` (tự cập nhật bằng trigger). Hai cột này không lặp lại ở từng bảng bên dưới.
- Xóa mềm bằng `deleted_at` ở `users`, `books`. Cột email dùng `citext`.
- Extension: `citext`, `pg_trgm`, `unaccent`. Hàm `f_unaccent()` bọc `unaccent` thành IMMUTABLE để dùng trong index.
- Ký hiệu: PK khóa chính, FK khóa ngoại, UQ duy nhất, NN không null, CK ràng buộc kiểm tra.

### 4.2 Kiểu liệt kê (enum)

| Enum | Giá trị |
|---|---|
| `user_role` | user, admin |
| `user_status` | unverified, active, locked |
| `payment_method` | cod, **banking** |
| `payment_status` | pending, success, failed, **expired**, **refunded** |
| `order_status` | **pending_payment**, pending_confirmation, **confirmed**, shipping, delivered, completed, cancelled, returned |
| `book_status` | active, hidden, discontinued |
| `content_status` | pending, approved, rejected |
| `stock_movement_type` | import, sale, cancel_release, return, adjustment |
| `discount_type` | percent, fixed |
| `return_status` | requested, approved, rejected, completed |
| `complaint_type` | order, product, payment, service, other |
| `complaint_status` | new, in_progress, resolved, rejected |
| `actor_type` | user, admin, system |

> Đã bỏ `wallet_tx_type`. Giá trị in đậm là thêm/thay đổi so với V1.

OTP không có bảng trong CSDL: lưu ở Redis, khóa dạng `otp:{mục đích}:{email}`, giá trị gồm mã đã băm và số lần nhập sai, TTL 10 phút.

### 4.3 Nhóm 1: người dùng

**users**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| email | citext | NN; UQ một phần `WHERE deleted_at IS NULL` |
| password_hash | text | NN (argon2/bcrypt) |
| full_name | varchar(100) | NN |
| phone | varchar(15) | |
| avatar_url | text | Đường dẫn Supabase Storage |
| birth_date | date | |
| role | user_role | NN, mặc định `user` |
| status | user_status | NN, mặc định `unverified` |
| email_verified_at | timestamptz | Null = chưa xác thực |
| locked_until | timestamptz | Khóa tạm do sai mật khẩu (số lần sai đếm ở Redis) |
| last_login_at | timestamptz | |
| deleted_at | timestamptz | Xóa mềm |

> Không còn trigger tự tạo ví. Không có bảng `wallets` hay `wallet_transactions`.

**addresses**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK users, NN; index |
| label | varchar(30) | Nhà, Cơ quan… |
| recipient_name | varchar(100) | NN |
| phone | varchar(15) | NN |
| address_line | varchar(500) | NN; nhập tay một dòng |
| is_default | boolean | NN, mặc định false; UQ một phần (user_id) WHERE is_default |

**saved_payment_methods** (dữ liệu mock)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK users, NN |
| type | varchar(20) | NN (card, bank…) |
| display_name | varchar(100) | NN |
| last4 | char(4) | |
| is_default | boolean | NN, mặc định false |

### 4.4 Nhóm 2: danh mục sách và kho

| Bảng | Cột | Ràng buộc / ghi chú |
|---|---|---|
| categories | id, parent_id, name varchar(100), slug varchar(120), sort_order int | PK id; FK parent_id → categories (2 cấp); UQ slug; NN name |
| authors | id, name varchar(150), slug varchar(160), bio text, avatar_url text | PK id; UQ slug; NN name; index GIN trigram trên name |
| publishers | id, name varchar(150), slug varchar(160) | PK id; UQ slug; NN name; index GIN trigram trên name |

**books**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| title | varchar(255) | NN; index GIN pg_trgm kèm unaccent |
| slug | varchar(280) | UQ, NN |
| description | text | |
| price | bigint | NN, CK ≥ 0 (giá niêm yết) |
| sale_price | bigint | CK ≥ 0 và ≤ price; null = không giảm |
| cover_url | text | Ảnh bìa chính |
| publisher_id | uuid | FK publishers |
| page_count | int | |
| publish_year | smallint | |
| language | varchar(20) | Mặc định `vi` |
| status | book_status | NN, mặc định `active` |
| stock | int | NN, CK ≥ 0; trừ ngay khi đặt, cộng lại khi hủy tự động hoặc trả hàng |
| rating_avg | numeric(3,2) | NN, mặc định 0 (trigger từ reviews đã duyệt) |
| rating_count | int | NN, mặc định 0 (trigger) |
| favorite_count | int | NN, mặc định 0 (trigger) |
| view_count | int | NN, mặc định 0 |
| sold_count | int | NN, mặc định 0; tăng khi đơn chuyển `delivered` (service layer, không giảm) |
| deleted_at | timestamptz | Xóa mềm |

| Bảng | Cột | Ràng buộc / ghi chú |
|---|---|---|
| book_authors | book_id, author_id, sort_order | PK (book_id, author_id); FK hai phía |
| book_categories | book_id, category_id | PK (book_id, category_id); FK hai phía |
| book_images | id, book_id, url text, sort_order int | PK id; FK books; NN url |
| favorites | user_id, book_id, created_at | PK (user_id, book_id); trigger cập nhật `books.favorite_count` |
| stock_imports | id, supplier_name varchar(150), note text, total_cost bigint, created_by | PK id; FK created_by → users |
| stock_import_items | id, import_id, book_id, quantity int, unit_cost bigint | PK id; FK import_id, book_id; CK quantity > 0 |

**stock_movements** (lịch sử biến động tồn kho)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | bigint | PK identity |
| book_id | uuid | FK books, NN |
| type | stock_movement_type | NN |
| quantity | int | NN; dương = nhập, âm = xuất |
| stock_after | int | NN (tồn thực sau biến động) |
| ref_type | varchar(20) | order, import, return, manual |
| ref_id | uuid | Id chứng từ liên quan |
| note | text | |
| created_by | uuid | FK users; null nếu hệ thống |

### 4.5 Nhóm 3: giỏ hàng, đơn hàng, thanh toán

| Bảng | Cột | Ràng buộc / ghi chú |
|---|---|---|
| carts | id, user_id | PK id; UQ user_id; FK users |
| cart_items | id, cart_id, book_id, quantity int, selected boolean (mặc định true) | PK id; UQ (cart_id, book_id); CK quantity > 0; **index cart_id** |

**coupons**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| code | varchar(30) | UQ, NN, CK chữ hoa |
| description | text | |
| discount_type | discount_type | NN |
| discount_value | bigint | NN, CK > 0; nếu `percent` thì ≤ 100 |
| max_discount | bigint | Trần giảm khi giảm theo phần trăm |
| min_order_amount | bigint | NN, mặc định 0 |
| payment_method | payment_method | Null = áp dụng mọi phương thức |
| starts_at | timestamptz | NN |
| ends_at | timestamptz | NN, CK > starts_at |
| usage_limit | int | Null = không giới hạn |
| per_user_limit | int | NN, mặc định 1 |
| used_count | int | NN, mặc định 0, CK ≤ usage_limit |
| is_active | boolean | NN, mặc định true |
| created_by | uuid | FK users (admin) |

**orders**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| code | varchar(20) | UQ, NN; tự sinh dạng `DH{YYMMDD}{6 số}` |
| user_id | uuid | FK users, NN |
| status | order_status | NN; index (status, created_at) |
| payment_method | payment_method | NN |
| idempotency_key | varchar(64) | NN; UQ theo cặp `(user_id, idempotency_key)` |
| recipient_name | varchar(100) | NN (chụp lại từ địa chỉ đã chọn) |
| recipient_phone | varchar(15) | NN (chụp lại) |
| ship_address_line | varchar(500) | NN (chụp lại) |
| note | text | |
| subtotal | bigint | NN, CK ≥ 0; tổng tiền hàng |
| discount_amount | bigint | NN, mặc định 0, CK ≥ 0 **và ≤ subtotal** |
| shipping_fee | bigint | NN, CK ≥ 0; lấy từ `system_settings` |
| total_amount | bigint | NN, CK ≥ 0 và = subtotal − discount_amount + shipping_fee |
| coupon_id | uuid | FK coupons |
| coupon_code | varchar(30) | Chụp lại mã đã dùng |
| paid_at | timestamptz | Banking: lúc webhook OK; COD: lúc giao xong |
| confirmed_at | timestamptz | |
| shipped_at | timestamptz | |
| delivered_at | timestamptz | |
| completed_at | timestamptz | |
| cancelled_at | timestamptz | Chỉ dùng khi banking hết hạn |

**order_items**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK orders, NN |
| book_id | uuid | FK books, NN |
| title_snapshot | varchar(255) | NN |
| cover_snapshot | text | |
| unit_price | bigint | NN, CK ≥ 0 (giá tại thời điểm mua) |
| quantity | int | NN, CK > 0 |
| line_total | bigint | NN, CK = unit_price × quantity |

**order_status_history**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | bigint | PK identity |
| order_id | uuid | FK orders, NN |
| from_status | order_status | Null khi tạo đơn |
| to_status | order_status | NN |
| actor_type | actor_type | NN |
| actor_id | uuid | FK users; null nếu hệ thống |
| note | text | |

**coupon_usages**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| coupon_id | uuid | FK coupons, NN |
| user_id | uuid | FK users, NN |
| order_id | uuid | FK orders, UQ, NN |
| discount_amount | bigint | NN |
| released_at | timestamptz | Đặt khi đơn banking tự hủy để hoàn lượt dùng |

**payments**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK orders, UQ, NN (mỗi đơn đúng một bản ghi) |
| method | payment_method | NN |
| amount | bigint | NN, CK > 0 |
| status | payment_status | NN, mặc định `pending` |
| paid_at | timestamptz | Banking: lúc webhook OK; COD: lúc admin xác nhận giao |
| transfer_ref | varchar(50) | Banking: nội dung chuyển khoản (= orders.code); UQ |
| qr_code_url | text | Banking: URL ảnh QR VietQR/Sepay |
| expires_at | timestamptz | Banking: `created_at + 10 phút`; null nếu COD |
| webhook_received_at | timestamptz | Banking: thời điểm nhận webhook Sepay xác nhận |
| gateway_transaction_id | varchar(100) | Banking: ID giao dịch từ Sepay (đối soát) |

**return_requests**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK orders, NN |
| user_id | uuid | FK users, NN |
| reason | text | NN |
| image_urls | text[] | Ảnh minh chứng |
| status | return_status | NN, mặc định `requested` |
| refund_amount | bigint | CK ≥ 0; tính khi admin duyệt |
| admin_note | text | |
| reviewed_by | uuid | FK users (admin) |
| reviewed_at | timestamptz | |
| bank_name | varchar(100) | NN; tên ngân hàng nhận hoàn tiền |
| bank_account_number | varchar(30) | NN; số tài khoản nhận hoàn |
| bank_account_name | varchar(100) | NN; tên chủ tài khoản |
| refund_transferred_at | timestamptz | Admin đánh dấu đã chuyển khoản xong |
| refund_transfer_note | text | Mã GD / ghi chú khi chuyển khoản |

UQ một phần: mỗi đơn chỉ một yêu cầu đang mở (`requested` hoặc `approved`).

**return_request_items**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| return_request_id | uuid | FK return_requests, NN |
| order_item_id | uuid | FK order_items, NN |
| quantity | int | NN, CK > 0 |

**UQ `(return_request_id, order_item_id)`** — tránh insert trùng sản phẩm trong một yêu cầu.

### 4.6 Nhóm 4: nội dung và khiếu nại

**reviews**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK users, NN |
| book_id | uuid | FK books, NN; UQ (user_id, book_id) |
| is_verified_purchase | boolean | NN, mặc định false; tính lúc viết |
| rating | smallint | NN, CK 1–5 |
| title | varchar(150) | |
| content | text | Phần cảm nhận, tùy chọn |
| image_urls | text[] | |
| status | content_status | NN, mặc định `pending`; index (book_id, status, created_at desc) |
| reject_reason | text | |
| reviewed_by | uuid | FK users (admin) |
| reviewed_at | timestamptz | |

**complaints**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| code | varchar(20) | UQ, NN; tự sinh dạng `KN{YYMMDD}{6 số}` |
| user_id | uuid | FK users, NN |
| order_id | uuid | FK orders, nullable |
| type | complaint_type | NN |
| subject | varchar(200) | NN |
| content | text | NN |
| image_urls | text[] | |
| status | complaint_status | NN, mặc định `new` |
| resolution_note | text | Phản hồi của admin |
| resolved_at | timestamptz | |

### 4.7 Nhóm 5: hệ thống

| Bảng | Cột | Ràng buộc / ghi chú |
|---|---|---|
| audit_logs | id bigint, admin_id uuid, action varchar(50), entity_type varchar(30), entity_id uuid, old_values jsonb, new_values jsonb, ip inet, user_agent text | PK id; FK admin_id; index (entity_type, entity_id), (admin_id, created_at); chỉ thêm |
| system_settings | key varchar(50), value jsonb | PK key |

Giá trị khởi tạo của `system_settings`:

| key | Giá trị | Ý nghĩa |
|---|---|---|
| return_window_days | 7 | Thời hạn trả hàng và tự hoàn tất |
| shipping_fee | 30000 | Phí ship cố định mọi đơn |
| low_stock_threshold | 5 | Ngưỡng cảnh báo sắp hết hàng |
| banking_qr_ttl_minutes | 10 | Thời hạn QR banking (phút) |

> Đã bỏ `topup_min`, `topup_max` (không còn ví ảo).

### 4.8 Quan hệ chính

| Quan hệ | Loại | Ghi chú |
|---|---|---|
| users – addresses | 1–n | Một địa chỉ mặc định mỗi người |
| users – saved_payment_methods, orders, reviews, complaints | 1–n | |
| users – carts | 1–1 | |
| books – authors / categories | n–n | Qua book_authors, book_categories |
| books – publishers | n–1 | |
| orders – order_items – books | 1–n–1 | order_items giữ bản chụp tên, giá |
| orders – payments | 1–1 | Mỗi đơn đúng một bản ghi thanh toán (`payments.order_id` UQ) |
| orders – coupons | n–1 | Cộng với coupon_usages để đếm lượt |
| orders – return_requests | 1–n | |
| books – reviews | 1–n | Mỗi người một review mỗi sách |
| users – favorites – books | n–n | `favorite_count` và cờ `is_favorited` |

### 4.9 Index, trigger và ràng buộc quan trọng

- **Tìm kiếm:** GIN `pg_trgm` + `f_unaccent()` trên `books.title`, `authors.name`, `publishers.name`; index `books(status, deleted_at)`.
- **Index hiệu năng:**
  - `orders(user_id, created_at desc)`
  - `orders(status, created_at)`
  - `order_items(order_id)`, `order_items(book_id)`
  - `cart_items(cart_id)` ← **V2 mới**
  - `stock_movements(book_id, created_at desc)`
  - `payments(order_id)` (đã UQ, index ngầm)
  - `return_requests(user_id)`, `return_requests(order_id)`
- **Chống trùng:** `orders(user_id, idempotency_key)`, `users.email` (chỉ tài khoản chưa xóa), `coupon_usages.order_id`, `reviews(user_id, book_id)`, một địa chỉ mặc định mỗi người, một yêu cầu trả hàng đang mở mỗi đơn (`uq_return_requests_open`), `payments.transfer_ref` (UQ), `return_request_items(return_request_id, order_item_id)` ← **V2 mới**.
- **Ràng buộc V2 mới:** `orders.discount_amount <= orders.subtotal`.
- **Trigger:**
  - `set_updated_at` trên mọi bảng có cột `updated_at`.
  - `favorites` cập nhật `books.favorite_count`.
  - `reviews` cập nhật `books.rating_avg` và `rating_count` (chỉ tính `approved`); trigger kích hoạt trên INSERT, UPDATE (rating/status/book_id), DELETE.
- **Mã tự sinh:** `orders.code` và `complaints.code` dùng sequence, múi giờ Asia/Ho_Chi_Minh.
- **Bảo mật (RLS):** RLS được bật trên mọi bảng, không tạo policy. NestJS kết nối bằng connection string Postgres hoặc service role (bỏ qua RLS). Mọi upload đi qua backend hoặc dùng signed URL.

## 5. Công nghệ

| Tầng | Công nghệ | Dùng cho |
|---|---|---|
| Ngôn ngữ | TypeScript 5.x, Node.js 24 LTS | Toàn hệ thống |
| Frontend | Next.js 16 (App Router), React 19 | Server Components, ISR/SSR, SEO |
| Giao diện | Tailwind CSS v4, shadcn/ui | UI, theme, responsive |
| Dữ liệu client | TanStack Query v5, Zustand | Cache dữ liệu, giỏ hàng tạm, bộ lọc |
| Form | React Hook Form + Zod | Schema dùng chung client và server |
| Backend | NestJS 11 (REST, module hóa, guard phân quyền), CommonJS | API, transaction |
| Tài liệu API | Swagger/OpenAPI (`@nestjs/swagger`) | Toàn bộ API |
| CSDL | Supabase PostgreSQL, Drizzle ORM hoặc Prisma | Transaction, khóa dòng, migration |
| Tìm kiếm | `pg_trgm` + `unaccent` | G01 |
| Redis | Redis 7/8 | Refresh token, OTP, đếm giới hạn, cache, nền cho BullMQ |
| Hàng đợi | BullMQ | Gửi mail, delayed job auto-cancel đơn banking (S07) |
| Xác thực | JWT access token ngắn hạn + refresh token trong Redis, OTP qua email, băm argon2 | G06–G08, M13, M14 |
| Email | Resend hoặc Nodemailer + React Email, gửi qua BullMQ | S01 |
| Tệp | Supabase Storage | Ảnh bìa, avatar, ảnh review, ảnh trả hàng |
| Thời gian thực | Supabase Realtime hoặc SSE | M06 |
| Thanh toán | COD và Internet Banking QR qua **Sepay** (webhook bank) | M03, M04 |
| QR code | VietQR API (generate QR chuyển khoản) | M04 |
| Biểu đồ | Recharts hoặc Apache ECharts | A08 |
| Kiểm thử | Vitest/Jest, Playwright (kèm kịch bản race condition tồn kho, QR hết hạn vs webhook cùng lúc) | Unit, E2E |
| DevOps | Docker Compose (Postgres, Redis, MailHog), GitHub Actions, Vercel + Supabase hoặc VPS | CI/CD |
| Giám sát | Sentry, log JSON (Pino) | NFR |

## 6. Các quyết định đã chốt

| Quyết định | Tác động |
|---|---|
| Dùng Redis cho phiên; dùng Swagger/OpenAPI | Không có bảng `refresh_tokens` |
| Xác thực tự xây (users, JWT, mail qua BullMQ); OTP gửi email, lưu Redis | Không có bảng `email_otps` |
| Backend là server riêng, truy cập CSDL qua connection string/service role | RLS bật không policy |
| Nhiều địa chỉ mỗi người, địa chỉ là một dòng văn bản | `addresses.address_line`, `orders.ship_address_line` |
| Bỏ đọc thử, sách nháp, sắp về, đặt trước | Không có G03, M05, S06, bảng `preorders` |
| Review chỉ từ người dùng, không bắt buộc đã mua, có nhãn Đã mua hàng | Không có bài phê bình của admin |
| Favorite hiển thị số lượt thích và trạng thái đã thích | `favorites` + `favorite_count` + `is_favorited` |
| Phương thức thanh toán đã lưu là mock | `saved_payment_methods` chỉ còn type, display_name, last4 |
| Phí vận chuyển cố định 30.000đ | `system_settings.shipping_fee` |
| **Bỏ ví tiền ảo** — dùng Internet Banking QR qua Sepay | Bỏ `wallets`, `wallet_transactions`, enum `wallet_tx_type`, trigger tạo ví; bỏ M17 |
| Thanh toán bằng COD hoặc banking (QR Sepay). QR hết hạn 10 phút → BullMQ delayed job tự hủy | Thêm `pending_payment`, `confirmed` vào `order_status`; thêm cột Sepay vào `payments` |
| **Không cho phép hủy đơn thủ công** | `cancelled` chỉ xảy ra khi banking hết hạn (S07); bỏ M07; bỏ `cancel_reason`, `cancelled_by` khỏi `orders` |
| COD khởi đầu `pending_confirmation`; Banking sau webhook khởi đầu `confirmed` | Luồng trạng thái mục 3.1 |
| Trả hàng hoàn tiền thủ công qua ngân hàng (không hoàn phí ship) | Thêm cột bank account vào `return_requests`; bỏ hoàn ví |
| `sold_count` tăng khi đơn chuyển `delivered` (service layer, không giảm khi trả) | Ghi chú ở `books.sold_count` |
| Rút gọn khiếu nại, sách, đơn, người dùng | Bỏ `complaint_messages`, `complaints.assigned_to`, `users.failed_login_count`, `isbn`; `stock` thay `stock_on_hand` |
| Bỏ thông báo trong ứng dụng; gợi ý làm sau bằng code JS | Bỏ `notifications`, `book_view_events`, `user_interest_scores`, `book_trending` |
| Quản lý schema bằng migration | Mục 7 |
| Admin xem và chuyển mọi trạng thái đơn; phản hồi khiếu nại gửi email | Mục 2.5, A06 |
| Chọn CommonJS cho backend NestJS | Giữ mặc định của `nest new` |

## 7. Migration

Schema nằm trong [supabase/migrations/](supabase/migrations/). Do dự án chưa chạy migration lên Supabase, toàn bộ thiết kế V2 đã được chuẩn hóa và cập nhật trực tiếp vào 7 file migration gốc để khi khởi chạy lần đầu database sẽ được tạo sạch sẽ 100%:

| File | Nội dung V2 |
|---|---|
| `20261018100001_init_extensions_enums` | Extension, hàm `f_unaccent`, `set_updated_at`, sequence; các enum V2 chuẩn (`payment_method`: cod, banking; `payment_status`: pending, success, failed, expired, refunded; `order_status`: có `pending_payment`, `confirmed`) |
| `20261018100002_users` | `users`, `addresses`, `saved_payment_methods` (đã bỏ bảng `wallets` và trigger ví) |
| `20261018100003_catalog_inventory` | `categories`, `authors`, `publishers`, `books`, liên kết, ảnh, favorites, nhập kho, biến động kho |
| `20261018100004_cart_orders_payments` | `carts`, `cart_items` (kèm index), `coupons`, `orders` (bỏ `cancelled_by`, `cancel_reason`, thêm check discount), `order_items`, `order_status_history`, `coupon_usages`, `payments` (bổ sung cột QR/Sepay), `return_requests` (bổ sung STK hoàn tiền), `return_request_items` (kèm unique) |
| `20261018100005_reviews_complaints` | `reviews` (kèm trigger rating), `complaints` |
| `20261018100006_system_triggers_rls` | `audit_logs`, `system_settings`, trigger `updated_at`, bật RLS |
| `20261018100007_seed_system_settings` | Cấu hình hệ thống ban đầu (`return_window_days`, `shipping_fee`, `low_stock_threshold`) |

Chạy lần đầu (trong thư mục `backend/`):

```powershell
npx supabase init                      # tạo supabase/config.toml, giữ nguyên thư mục migrations
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push                   # áp dụng toàn bộ 7 file migration V2 lên Supabase
```

> **Quy tắc:** Sau khi đã `db push` lên môi trường dùng chung/production, bất kỳ thay đổi schema nào trong tương lai mới bắt buộc phải tạo file migration mới (`008...`) dùng `ALTER TABLE`. Xem [dbupdate.md](dbupdate.md) để nắm rõ lịch sử và các quyết định thay đổi từ V1 sang V2.
