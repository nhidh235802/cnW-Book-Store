# Đặc tả hệ thống Nhà sách trực tuyến

Phiên bản 4.1 (V2). Gồm đặc tả chức năng, quy tắc nghiệp vụ và thiết kế CSDL PostgreSQL (Supabase). Schema được quản lý bằng migration trong [supabase/migrations/](../supabase/migrations/) (mục 7).

> **Lưu ý:** Đây là bản cập nhật từ V1.

## 1. Phạm vi và vai trò

Hệ thống có 3 vai trò. Các mục đã loại khỏi phạm vi: 2FA, nhập/xuất hàng loạt, quản lý banner/cấu hình qua giao diện, API vận chuyển thật, sao lưu, đa ngôn ngữ, PWA, đọc thử, đặt trước, trạng thái sách nháp/sắp về, **ví tiền ảo**, **hủy đơn thủ công**.

| Vai trò | Mô tả | Quyền chính |
|---|---|---|
| Khách (Guest) | Chưa đăng nhập | Xem danh sách, tìm kiếm, xem chi tiết, đọc review, giỏ hàng tạm, đăng ký, đăng nhập, đặt hàng không cần tài khoản (chỉ trả trước banking, không coupon, xem G09) |
| Thành viên (Member) | Đã đăng nhập, kế thừa quyền Guest | Đặt hàng, thanh toán (COD hoặc banking QR), viết review, theo dõi đơn, yêu cầu trả hàng và điền thông tin nhận hoàn tiền, lịch sử giao dịch, yêu thích, sổ địa chỉ, hồ sơ, khiếu nại |
| Quản lý (Admin) | Quản lý nhà sách | Kho, mã giảm giá, đơn hàng, duyệt review, duyệt trả hàng, khiếu nại, báo cáo, nhật ký hoạt động |

Ưu tiên: **P1** = bắt buộc cho bản chạy được (MVP); **P2** = làm sau khi P1 ổn định. Mã chức năng: G (Guest), M (Member), A (Admin), S (hệ thống tự động). Mã không đánh số lại để giữ tham chiếu, nên có số bị khuyết (G03, M05, M07, M10, M17, A10, S02, S03, S06). Phần vận chuyển chỉ mô phỏng (nhà sách nhỏ, không tích hợp đơn vị vận chuyển): admin tự chỉnh trạng thái đơn như đang giao.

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
| G09 | Đặt hàng không cần tài khoản | Giỏ tạm không rỗng, tồn đủ | Danh sách sách, họ tên, SĐT, email, địa chỉ giao (nhập tay), idempotency key | Đơn + QR banking; email thông báo trạng thái | **Chỉ trả trước banking (QR Sepay), không COD, không coupon.** SĐT và email bắt buộc để nhận thông báo cập nhật trạng thái qua email (S01); không có tài khoản hay trang quản lý đơn, chỉ có xem lại xác nhận bằng `trackingToken` (hạn 24 giờ) và tra cứu trạng thái bằng mã đơn + email (`POST /orders/track`, xem API.md). Cùng cơ chế QR 10 phút, thanh toán lại khi `failed`, tự hủy khi hết hạn như Member. Không có review, khiếu nại, trả hàng, hoàn tiền. Đơn `delivered` rồi `completed` ngay. Đơn lưu `user_id = null` và `guest_email` | P2 |

### 2.2 Thành viên (Member)

| Mã | Chức năng | Điều kiện | Input | Output | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|---|---|---|
| M01 | Quản lý giỏ hàng (đồng bộ) | Đã đăng nhập | ID sách, số lượng | Giỏ hàng lưu DB | Thêm/sửa/xóa; cảnh báo khi giá hoặc tồn kho thay đổi; chọn một phần sản phẩm để thanh toán | P1 |
| M02 | Áp dụng mã giảm giá | Giỏ không rỗng | Mã | Số tiền giảm, tổng mới | Kiểm tra theo luật cứng của coupon (hạn dùng, chi tiêu tối thiểu, phương thức thanh toán, giới hạn lượt); tối đa 1 mã/đơn | P1 |
| M03 | Đặt hàng | Giỏ không rỗng, đã chọn địa chỉ, tồn đủ | Địa chỉ giao (chọn từ sổ địa chỉ), phương thức thanh toán (COD hoặc banking), mã giảm giá, ghi chú, idempotency key | Đơn hàng + mã đơn | Chạy trong một transaction: trừ tồn bằng UPDATE có điều kiện, tạo đơn và chi tiết (chụp lại giá và địa chỉ), xóa `cart_items` đã chọn khỏi giỏ. Phí ship cố định lấy từ `system_settings`. COD vào thẳng `pending_confirmation`; Banking vào `pending_payment` kèm QR Sepay. Trước khi gửi đơn hiện popup xác nhận, nói rõ đơn **không thể hủy** sau khi đặt | P1 |
| M04 | Thanh toán | Đang đặt hàng | Phương thức: COD hoặc banking | Bản ghi `payments`; QR code nếu banking | COD: `payments` ghi `pending`, chuyển `success` khi admin xác nhận giao (thu tiền). Banking: tạo QR VietQR/Sepay với `transfer_ref = orders.code`, hết hạn sau 10 phút (`expires_at`); nhận webhook từ Sepay để xác nhận; giao dịch `failed` được thanh toán lại trong 10 phút đó (đơn hiện ở mục/badge tạm "cần thanh toán lại", `failed` → `pending`, giữ nguyên `expires_at`); nếu hết hạn (chưa trả hoặc vẫn `failed`) thì BullMQ delayed job tự động hủy đơn và cộng lại stock | P1 |
| M06 | Theo dõi đơn hàng | Đơn của chính mình | Mã đơn | Chi tiết đơn + dòng thời gian trạng thái | Cập nhật khi admin đổi trạng thái (realtime hoặc tải lại định kỳ) | P1 |
| M08 | Yêu cầu trả hàng | Đơn `delivered`, trong 7 ngày (không áp dụng khi đang `shipping`/`delivery_refused`, đơn guest, đơn đã `completed`) | Mã đơn (trả toàn bộ đơn, không tách từng sách), lý do, ảnh minh chứng, tick cam kết "tôi chưa bóc seal" | Yêu cầu chờ duyệt | Vào từ mục "Hàng đã giao" (kiểu Shopee). Admin duyệt thì đơn chuyển `returned`, cộng lại kho, khách thấy badge "bạn có form hoàn tiền cho đơn X" (M19). Mỗi đơn chỉ một yêu cầu; bị từ chối là kết thúc, không gửi lại | P2 |
| M19 | Điền thông tin nhận hoàn tiền và lịch sử giao dịch | Yêu cầu trả hàng đã duyệt (`approved`) | Tên ngân hàng, số tài khoản, tên chủ tài khoản | Hoàn tiền xong (mô phỏng), toast thông báo, ghi vào lịch sử giao dịch | Form autofill từ `user_bank_accounts` (mặc định), khách được sửa và chọn lưu lại. Gửi form xong thì `return_requests.status = completed`, `payments.status = refunded`, hoàn ngay (không hoàn phí ship). Mục "Hàng đã giao" có bộ lọc: `delivered` (còn trả được), `returned` chưa điền form hoàn tiền. Lịch sử giao dịch (chỉ Member) hợp nhất `payments` và `return_requests`, không có bảng riêng | P2 |
| M09 | Viết review | Đã đăng nhập (không bắt buộc đã mua) | Sách, sao (1–5), tiêu đề, nội dung, ảnh (tùy chọn) | Review chờ duyệt | Gộp đánh giá và cảm nhận làm một; mỗi người một review cho mỗi sách; hiển thị sau khi admin duyệt; gắn nhãn Đã mua hàng nếu có đơn `delivered`/`completed` chứa sách đó | P1 |
| M11 | Danh sách yêu thích | Đã đăng nhập | ID sách | Danh sách yêu thích; số lượt thích và cờ đã thích trên mỗi sách | Thêm/bỏ; `favorite_count` cập nhật bằng trigger | P1 |
| M12 | Quản lý hồ sơ | Đã đăng nhập | Tên, ảnh, SĐT, ngày sinh; tài khoản ngân hàng nhận hoàn tiền | Hồ sơ cập nhật | Ảnh lưu Supabase Storage (≤ 2MB); tài khoản ngân hàng lưu ở `user_bank_accounts` để autofill form hoàn tiền; lịch sử giao dịch xem ở M19 | P1 |
| M18 | Quản lý sổ địa chỉ | Đã đăng nhập | Người nhận, SĐT, địa chỉ (một dòng), nhãn, cờ mặc định | Danh sách địa chỉ | Tối đa 10 địa chỉ/người, đúng một địa chỉ mặc định; đổi mặc định trong một transaction; xóa địa chỉ mặc định thì tự chọn địa chỉ còn lại gần nhất; đơn cũ không bị ảnh hưởng vì đã chụp lại | P1 |
| M13 | Đổi mật khẩu | Đã đăng nhập | Mật khẩu cũ, mật khẩu mới | Thành công; thu hồi các phiên khác | Mật khẩu mới phải khác cũ; xóa refresh token của người dùng trong Redis | P1 |
| M14 | Quên mật khẩu | Email tồn tại | Email, OTP nhận qua email, mật khẩu mới | Mật khẩu được đặt lại | Dùng cùng cơ chế OTP với G07 (Redis, mục đích `reset_password`); luôn trả thông báo trung tính | P1 |
| M15 | Gợi ý sản phẩm theo xu hướng | Không bắt buộc đăng nhập | Lịch sử xem, mua, yêu thích; xu hướng chung | Danh sách gợi ý ở trang chủ/chi tiết | Điểm = sở thích thể loại/tác giả của người dùng + độ phổ biến 30 ngày (xem, bán, yêu thích); người mới dùng bán chạy chung. Làm sau bằng code JS, chưa có bảng riêng | P2 |
| M16 | Gửi khiếu nại | Đã đăng nhập | Loại, đơn liên quan (tùy chọn, phải là đơn của chính mình), nội dung, ảnh | Phiếu khiếu nại, trạng thái Mới | Theo dõi trạng thái và phản hồi của admin trong hồ sơ; mỗi phản hồi cũng gửi email cho người dùng | P1 |

### 2.3 Quản lý (Admin)

| Mã | Chức năng | Input | Output | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|---|---|
| A01 | Quản lý kho | Sách (tên, tác giả, NXB, thể loại, giá, mô tả, ảnh, trạng thái); phiếu nhập kho; điều chỉnh tồn | Sách, tồn kho, lịch sử biến động | CRUD sách và danh mục/tác giả/NXB; slug duy nhất; xóa mềm; mọi thay đổi tồn đều ghi một dòng `stock_movements`; cảnh báo sắp hết hàng theo `low_stock_threshold`; trạng thái sách: đang bán, ẩn, ngừng kinh doanh | P1 |
| A02 | Quản lý mã giảm giá | Mã, loại giảm, giá trị, luật (chi tiêu tối thiểu, phương thức thanh toán, thời gian), giới hạn lượt | Coupon được tạo/sửa/tắt | Luật cứng, không viết biểu thức động; thống kê lượt dùng | P1 |
| A03 | Quản lý đơn hàng | Lọc theo trạng thái, ngày, mã, khách | Danh sách, chi tiết, trạng thái mới | Chỉ chuyển trạng thái theo luồng hợp lệ (mục 3); vì vận chuyển chỉ mô phỏng nên admin tự chỉnh trạng thái như đang giao (`shipping`, `delivery_refused`, `delivered`); in phiếu; gửi email cho khách (kể cả guest) | P1 |
| A04 | Nhật ký hoạt động | Lọc theo người, hành động, ngày | Danh sách log | Ghi ai, làm gì, trên đối tượng nào, giá trị trước/sau, IP, thời gian; chỉ đọc | P2 |
| A05 | Duyệt review | ID review, quyết định, lý do | Review Đã duyệt / Bị từ chối | Hàng chờ duyệt; xem trước; từ chối kèm lý do gửi cho tác giả | P1 |
| A06 | Xử lý khiếu nại | ID khiếu nại, trạng thái, phản hồi | Khiếu nại cập nhật, phản hồi gửi khách | Trạng thái Mới → Đang xử lý → Đã giải quyết/Từ chối; phản hồi lưu ở `complaints.resolution_note`, gửi email qua hàng đợi (S01). Một khiếu nại chỉ có một phản hồi của admin | P1 |
| A07 | Duyệt trả hàng và hoàn tiền | ID yêu cầu, quyết định | Hoàn kho, đơn `returned` | Admin duyệt → đơn `delivered` → `returned`, cộng kho, tính `refund_amount`, yêu cầu `approved`. Khách điền thông tin ngân hàng (M19) thì hoàn tiền xong: `refund_transferred_at`, `payments.status = 'refunded'`, yêu cầu `completed`. Hệ thống mô phỏng nên admin không phải chuyển khoản thật | P2 |
| A08 | Phân tích báo cáo | Khoảng ngày, kiểu nhóm | Doanh thu (chỉ tính đơn `completed`; đơn trả hàng chưa từng `completed` nên không cần trừ, khoản hoàn chờ khách điền STK hiện thành dòng riêng), số đơn theo trạng thái, top bán chạy, tồn kho, khách mới, tỷ lệ đơn banking hết hạn, mã giảm giá hiệu quả; xuất CSV | Truy vấn tổng hợp, cache vài phút bằng Redis | P1 |
| A09 | Quản lý người dùng (tối thiểu) | Từ khóa | Danh sách, khóa/mở khóa | Khóa tài khoản thì xóa phiên trong Redis; có thể bỏ nếu cần rút gọn. Đổi `role` (tạo tài khoản admin) chỉ là API nội bộ của BE, không có giao diện FE | P2 |

### 2.4 Chức năng hệ thống tự động

| Mã | Chức năng | Kích hoạt | Mô tả | Ưu tiên |
|---|---|---|---|---|
| S01 | Gửi email bất đồng bộ | OTP, xác nhận đơn, đổi trạng thái, phản hồi khiếu nại | Hàng đợi BullMQ (Redis), thử lại khi lỗi, có giới hạn tốc độ. Email là kênh thông báo duy nhất | P1 |
| S04 | Tính lại số liệu tổng hợp | Có review/yêu thích mới | Cập nhật `rating_avg`, `rating_count`, `favorite_count`. Đã làm bằng trigger trong CSDL (mục 4.9) | P1 |
| S05 | Tính xu hướng gợi ý | Hằng ngày | Không cần job: M15 tính ngay khi gọi `GET /recommendations`; chưa có bảng lưu | P2 |
| S07 | Tự động hủy đơn banking hết hạn | 10 phút sau khi tạo đơn banking | BullMQ delayed job: `UPDATE orders SET status='cancelled' WHERE id=? AND status='pending_payment'`; nếu 0 rows thì skip (đã confirmed). Cộng lại stock + `stock_movements (cancel_release)` + hoàn lượt coupon + `payments.status='expired'` + `order_status_history` + email thông báo | P1 |
| S08 | Tự hoàn kho đơn không nhận hàng | `refused_restock_days` (7 ngày) sau khi đơn vào `delivery_refused` | Job định kỳ: `UPDATE orders SET status='returned' WHERE id=? AND status='delivery_refused'`; nếu 0 rows thì skip. Cộng lại stock + `stock_movements (refused_return)`; COD: `payments` `pending` → `failed`; banking đã trả: `payments` giữ `success`, khách mất tiền; ghi `order_status_history` (system) + email | P1 |
| S09 | Tự hoàn tất đơn đã giao | `return_window_days` (7 ngày) sau `delivered` mà không có yêu cầu trả hàng | `delivered` → `completed` (khách cũng có thể tự bấm hoàn tất sớm). Đơn guest chuyển `completed` ngay khi `delivered` | P1 |

### 2.5 Admin theo dõi và quản lý trạng thái đơn hàng

Admin xem được mọi đơn ở mọi trạng thái và là người chuyển trạng thái theo bảng 3.1.

| Việc admin làm | Điều kiện | Kết quả |
|---|---|---|
| Theo dõi mọi đơn | Admin | Bảng đếm số đơn theo từng trạng thái; danh sách lọc theo trạng thái, ngày, mã đơn, khách, phương thức thanh toán; xem chi tiết và lịch sử đổi trạng thái |
| Xác nhận đơn COD | Đơn `pending_confirmation` | `pending_confirmation` → `confirmed` |
| Bàn giao vận chuyển | Đơn `confirmed` | `confirmed` → `shipping` |
| Xác nhận giao thành công | Đơn `shipping` | `shipping` → `delivered` (đơn guest: sau đó chuyển `completed` ngay trong cùng transaction); COD: `payments.status = 'success'`; `books.sold_count` tăng |
| Ghi nhận khách không nhận hàng | Đơn `shipping` | `shipping` → `delivery_refused`; sau 7 ngày hệ thống tự chuyển `returned` và cộng kho (S08) |
| Chốt hoàn tất | Đơn `delivered` (hoặc khách tự bấm, hoặc tự động sau 7 ngày) | `delivered` → `completed` |
| Duyệt trả hàng | Đơn `delivered`, yêu cầu trong 7 ngày | `delivered` → `returned`; cộng lại kho; chờ khách điền thông tin ngân hàng để nhận hoàn |

Database chặn mọi bước chuyển sai thứ tự bằng trigger `trg_orders_guard_status`, nên đơn guest vẫn đi `shipping` → `delivered` → `completed` (hai bước liên tiếp). Mỗi lần chuyển ghi `order_status_history` và nhật ký admin (A04), đồng thời gửi email cho khách (S01).

## 3. Luồng đơn hàng và quy tắc nghiệp vụ

**COD (chỉ Member):** `pending_confirmation` → `confirmed` → `shipping` → `delivered` → `completed`; nhánh `delivery_refused` từ `shipping` → (7 ngày) `returned`; nhánh `returned` từ `delivered` (trong 7 ngày, admin duyệt).

**Banking (QR Sepay, Member và Guest):** `pending_payment` → [webhook OK] → `confirmed` → `shipping` → `delivered` → `completed`; nhánh `cancelled` từ `pending_payment` (BullMQ job sau 10 phút); nhánh `delivery_refused` từ `shipping` → (7 ngày) `returned`; nhánh `returned` từ `delivered` (chỉ Member). Đơn guest sau `delivered` được chuyển `completed` ngay.

**Không có hủy thủ công** (Member hay Guest, trả trước hay trả sau; popup xác nhận khi đặt cảnh báo điều này). `cancelled` chỉ xảy ra tự động khi QR banking hết hạn 10 phút.

**Không nhận hàng:** `delivery_refused` thể hiện khách cố ý không nhận hàng sau khi hết bước `shipping`. Sau `refused_restock_days` (7 ngày) đơn tự chuyển `returned` và hàng về kho. Đơn trả trước: khách mất tiền (không hoàn). Đơn COD: khách không mất tiền, `payments` chuyển `failed`. Guest không có hoàn tiền.

### 3.1 Bảng chuyển trạng thái

| Trạng thái (mã) | Chuyển được sang | Ai thực hiện | Tác động kho và tiền |
|---|---|---|---|
| Chờ thanh toán (`pending_payment`) | Đã xác nhận (`confirmed`) | Hệ thống (webhook Sepay) | Stock đã trừ lúc đặt; `payments.status = 'success'`; `webhook_received_at` ghi lại |
| Chờ thanh toán (`pending_payment`) | Đã hủy (`cancelled`) | Hệ thống (BullMQ job 10 phút) | Cộng lại stock; `stock_movements (cancel_release)`; hoàn lượt coupon; `payments.status = 'expired'` |
| Chờ xác nhận (`pending_confirmation`) | Đã xác nhận (`confirmed`) | Admin | Không đổi tồn kho; COD chưa thu tiền |
| Đã xác nhận (`confirmed`) | Đang giao (`shipping`) | Admin | Bàn giao đơn vị vận chuyển |
| Đang giao (`shipping`) | Không nhận hàng (`delivery_refused`) | Admin | Chưa đổi kho; bắt đầu đếm `refused_restock_days` |
| Không nhận hàng (`delivery_refused`) | Trả hàng (`returned`) | Hệ thống (job sau 7 ngày) | Cộng lại kho; `stock_movements (refused_return)`; COD: `payments.status = 'failed'`; banking: giữ `success`, không hoàn |
| Đang giao (`shipping`) | Đã giao (`delivered`) | Admin | COD: `payments.status = 'success'`, `paid_at = now()`; `books.sold_count` tăng (service layer) |
| Đã giao (`delivered`) | Hoàn tất (`completed`) | Hệ thống sau 7 ngày không có yêu cầu trả, hoặc khách xác nhận, hoặc admin (đơn guest: ngay khi giao xong) | Chốt doanh thu |
| Đã giao (`delivered`) | Trả hàng (`returned`) | Admin duyệt yêu cầu trong 7 ngày | Cộng lại kho; `payments.status = 'refunded'` sau khi khách điền thông tin ngân hàng (M19) |

**Bảng map `payments.status`:**

| Sự kiện | `payments.status` |
|---|---|
| Tạo đơn banking hoặc COD | `pending` |
| Webhook Sepay xác nhận | `pending` → `success` |
| Giao dịch banking lỗi | `pending` → `failed`; thanh toán lại `failed` → `pending` trong 10 phút |
| QR hết hạn 10 phút (chưa trả hoặc vẫn `failed`) | `pending`/`failed` → `expired` |
| Đơn COD không nhận hàng, thành `returned` | `pending` → `failed` |
| Đơn banking đã trả không nhận hàng | giữ `success`, không hoàn |
| Admin xác nhận giao COD (thu tiền) | `pending` → `success` |
| Admin duyệt trả hàng + khách điền thông tin nhận hoàn | `success` → `refunded` |

### 3.2 Quy tắc nghiệp vụ trọng yếu

| Quy tắc | Nội dung |
|---|---|
| Trừ tồn khi đặt | `UPDATE books SET stock = stock - q WHERE id = … AND stock >= q`, kiểm tra số dòng bị ảnh hưởng. Khóa sách theo thứ tự id tăng dần để tránh deadlock. Cộng lại và ghi `stock_movements` khi: hủy tự động (banking hết hạn, `cancel_release`), đơn không nhận hàng tự về kho (`refused_return`), hoặc trả hàng được duyệt (`return`) |
| Chống race condition | Ngoài trigger ở mục 4.9, mọi đổi trạng thái dùng `UPDATE … WHERE status = <trạng thái cũ>`; chỉ một bên thắng. Job auto-cancel banking: nếu 0 rows affected (webhook đã confirmed trước) thì bỏ qua. Duyệt trả hàng dùng `SELECT … FOR UPDATE`; job S08 dùng điều kiện trạng thái |
| Chống trùng đơn | Member: `(user_id, idempotency_key)` duy nhất; Guest (`user_id` null): `idempotency_key` duy nhất (unique index một phần) |
| Đơn guest | `user_id = null`, bắt buộc `guest_email` và `recipient_phone`; chỉ `banking`, không `coupon_id` (CHECK `ck_orders_guest`). Thông báo trạng thái gửi qua email; không có trang đơn của tài khoản, chỉ tra cứu được bằng `orders.code` + `guest_email` (`POST /orders/track`) hoặc `trackingToken` lúc đặt. Sau `delivered` chuyển `completed` ngay (hai bước liên tiếp trong cùng transaction); không trả hàng (FK `return_requests(order_id, user_id)` không khớp được đơn có `user_id` null), review, khiếu nại |
| Không nhận hàng | Admin chuyển `shipping` → `delivery_refused`; job S08 sau `refused_restock_days` (7) chuyển `returned` có điều kiện `WHERE status='delivery_refused'`, cộng kho. COD: `payments` → `failed`; banking đã trả: không hoàn tiền |
| Thanh toán lại | `payments` banking `failed` → `pending` được phép khi chưa quá `expires_at`; `expires_at` không gia hạn. Quá hạn mà vẫn `failed`/`pending` thì job hủy xử lý như chưa trả |
| `sold_count` | Tăng khi admin chuyển sang `delivered` (không tăng với đơn `delivery_refused`). Không giảm khi trả hàng. Cập nhật bằng service layer, không trigger |
| Thanh toán banking (Sepay) | Khi đặt đơn banking: tạo `payments` với `transfer_ref = orders.code`, `expires_at = now() + banking_qr_ttl_minutes * interval '1 minute'`; tạo QR và delayed job cùng thời hạn. Xác thực webhook rồi gọi `record_payment_webhook_event` trong cùng transaction xử lý đơn. Một giao dịch có `amount >= orders.total_amount`, được nhận trước `expires_at`, chỉ xác nhận khi đơn còn `pending_payment`; chuyển `payments` sang `success`, đơn sang `confirmed`, ghi các mốc thời gian và lịch sử. Giao dịch thiếu tiền không tự cộng dồn; tiền dư/thiếu/đến muộn được đối soát. Một dòng sự kiện cho mỗi `gateway_transaction_id`; nhận lại thì tăng `receipt_count`, cập nhật `last_received_at`, giữ kết quả/payload ban đầu và không xử lý đơn lần nữa. Xem quy tắc chi tiết bên dưới |
| Hủy tự động banking | BullMQ delayed job sau 10 phút: `UPDATE orders SET status='cancelled' WHERE id=? AND status='pending_payment'`; nếu 0 rows skip. Nếu thành công: cộng lại stock + `stock_movements` + hoàn lượt coupon + `payments.status='expired'` + `order_status_history (actor_type='system')` + email |
| Trả hàng và hoàn tiền | Chỉ Member, chỉ đơn `delivered` trong `return_window_days`; phải tick cam kết chưa bóc seal (`seal_confirmed`). Luồng: `requested` → admin duyệt (`approved`: đơn `returned`, cộng kho, tính `refund_amount`) → khách điền thông tin ngân hàng (autofill từ `user_bank_accounts`) → `completed` + `payments.status = 'refunded'` + `refund_transferred_at` (hoàn mô phỏng). Trả toàn bộ đơn, mỗi đơn một yêu cầu (bị từ chối là kết thúc); khi duyệt cộng kho cho mọi dòng `order_items`. **Công thức hoàn tiền:** `refund_amount = subtotal - discount_amount` — **không hoàn phí vận chuyển**. Khách không điền STK thì yêu cầu giữ `approved`, cửa hàng không chịu thiệt |
| Doanh thu | Chỉ tính đơn `completed`. Đơn trả hàng đã `returned` từ `delivered` nên chưa từng vào doanh thu; không cần trừ ngược. Khoản hoàn đang chờ khách điền STK (yêu cầu `approved`) báo cáo riêng một dòng. Đơn banking đã trả mà không nhận hàng: không vào doanh thu `completed`, ghi nhận riêng là khoản giữ lại |
| Mã giảm giá | Luật cứng: chi tiêu tối thiểu, phương thức thanh toán (có thể trống), thời gian, tổng lượt, lượt mỗi người. Tăng `used_count` bằng UPDATE có điều kiện trong cùng transaction tạo đơn. Hoàn lượt coupon khi đơn banking tự hủy (`released_at = now()`, `used_count - 1`) |
| Review | Mỗi người một review cho mỗi sách, không bắt buộc đã mua; hiển thị sau khi admin duyệt; nhãn Đã mua hàng tính lúc viết dựa trên đơn `delivered`/`completed` chứa sách đó; nhãn là snapshot |
| Yêu thích | `favorites` lưu theo người dùng; `favorite_count` cập nhật bằng trigger; API sách trả thêm cờ `is_favorited` cho người đăng nhập |
| Gợi ý | `GET /recommendations` tính trực tiếp từ đơn mua và yêu thích (xem M15, không dùng lượt xem); chưa có bảng riêng |
| Vai trò của Redis | Refresh token và phiên; OTP email (TTL 10 phút) và bộ đếm giới hạn; hàng đợi BullMQ (gửi email, delayed job auto-cancel); cache trang chủ và báo cáo |
| Việc do code backend đảm nhiệm | Giới hạn 10 địa chỉ/người; tăng `view_count` có chống nhiễu; đổi địa chỉ mặc định trong một transaction; kiểm tra hạn trả hàng (`return_window_days`) và chủ đơn trước khi tạo yêu cầu; điền `reviewed_by`/`reviewed_at`/`returned_at` và các mốc thời gian của đơn; đối chiếu `payments` với `orders` trong cùng transaction; tính `refund_amount`; (trigger DB đã chặn bước chuyển sai, backend vẫn nên kiểm tra để trả lỗi rõ); tính nhãn Đã mua hàng; tăng `sold_count` khi chuyển `delivered`; xác thực chữ ký webhook Sepay |

**Quy tắc phân loại giao dịch banking:**

- Không tìm thấy đơn: `unmatched`, giữ dữ liệu nhận được để đối soát.
- Đơn đã hủy, hoặc đơn còn chờ nhưng webhook được nhận từ `expires_at` trở đi: `late`, không xác nhận đơn, không gia hạn QR. Mốc hết hạn dựa trên thời điểm server nhận webhook, không phụ thuộc job hủy đã chạy hay chưa.
- Đơn còn `pending_payment`, chưa hết hạn: một giao dịch bằng tổng đơn là `matched`, lớn hơn là `overpaid`; cả hai đều đủ điều kiện xác nhận. `payments.amount` luôn là số tiền phải trả, còn `payment_webhook_events.amount` là số thực nhận. Phần dư chỉ ghi nhận để đối soát, không tự hoàn trong luồng này.
- Một giao dịch nhỏ hơn tổng đơn là `underpaid`: đơn giữ `pending_payment`. Không tự cộng dồn nhiều giao dịch thiếu tiền hoặc cho chuyển bù phần còn lại; các khoản thiếu được đối soát riêng.
- Giao dịch mới chuyển thêm cho đơn đã thanh toán được ghi `overpaid` để đối soát; không xác nhận lại đơn hay thay mã giao dịch đã chốt trong `payments`.
- Cùng `gateway_transaction_id` gửi lại: hàm trả `is_new = false`, chỉ tăng số lần nhận và cập nhật thời điểm nhận cuối. `duplicate` không phải giá trị của `result`; không ghi đè `matched`/`underpaid`/`overpaid`/`late`/`unmatched` ban đầu.
- Hàm ghi sự kiện không tự xác nhận đơn. Handler phải gọi hàm và xử lý payment/đơn trong cùng transaction; nếu transaction lỗi thì ghi sự kiện cũng rollback, lần gửi lại có thể xử lý lại. Chỉ phát thông báo sau commit.

## 4. Thiết kế CSDL (PostgreSQL / Supabase)

34 bảng, chia 5 nhóm: người dùng; danh mục sách và kho; giỏ hàng và đơn hàng; nội dung và liên hệ; hệ thống.

### 4.1 Quy ước chung

- Khóa chính: `uuid` mặc định `gen_random_uuid()`; bảng log/sự kiện dùng `bigint generated always as identity`.
- Tiền VND lưu `bigint` (không số lẻ); mọi cột tiền có ràng buộc ≥ 0 trừ khi ghi khác.
- Thời gian dùng `timestamptz` (UTC). Hầu hết bảng có `created_at` (trừ bảng liên kết `book_authors`, `book_categories` và `cart_merges`); bảng có thể sửa có thêm `updated_at` (tự cập nhật bằng trigger). Hai cột này không lặp lại ở từng bảng bên dưới.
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
| `order_status` | **pending_payment**, pending_confirmation, **confirmed**, shipping, **delivery_refused**, delivered, completed, cancelled, returned |
| `book_status` | active, hidden, discontinued |
| `content_status` | pending, approved, rejected |
| `blog_post_status` | draft, published, archived |
| `contact_message_status` | new, in_progress, replied, closed |
| `newsletter_status` | active, unsubscribed |
| `stock_movement_type` | import, sale, cancel_release, return, **refused_return**, adjustment |
| `discount_type` | percent, fixed |
| `return_status` | requested (chờ duyệt), approved (đã duyệt, chờ khách điền STK), rejected, completed (đã hoàn) |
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

**user_bank_accounts** (tài khoản nhận hoàn tiền, dùng autofill form hoàn tiền)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK users, NN; index |
| bank_name | varchar(100) | NN |
| account_number | varchar(30) | NN |
| account_name | varchar(100) | NN |
| is_default | boolean | NN, mặc định false; UQ một phần (user_id) WHERE is_default |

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
| stock | int | NN, CK ≥ 0; trừ ngay khi đặt, cộng lại khi hủy tự động, đơn không nhận hàng về kho hoặc trả hàng |
| rating_avg | numeric(3,2) | NN, mặc định 0, CK 0–5 (trigger từ reviews đã duyệt) |
| rating_count | int | NN, mặc định 0, CK ≥ 0 (trigger) |
| favorite_count | int | NN, mặc định 0, CK ≥ 0 (trigger) |
| view_count | int | NN, mặc định 0, CK ≥ 0 |
| sold_count | int | NN, mặc định 0, CK ≥ 0; tăng khi đơn chuyển `delivered` (service layer, không giảm) |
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
| quantity | int | NN; CK theo loại: `sale` < 0; `import`, `cancel_release`, `return`, `refused_return` > 0; `adjustment` ≠ 0 |
| stock_after | int | NN (tồn thực sau biến động) |
| ref_type | varchar(20) | order, import, return, manual |
| ref_id | uuid | Id chứng từ liên quan (đơn, phiếu nhập…). UQ một phần `(type, ref_id, book_id)` cho `sale`, `cancel_release`, `refused_return`, `return` để không ghi kho hai lần cho cùng chứng từ |
| note | text | |
| created_by | uuid | FK users; null nếu hệ thống |

### 4.5 Nhóm 3: giỏ hàng, đơn hàng, thanh toán

| Bảng | Cột | Ràng buộc / ghi chú |
|---|---|---|
| carts | id, user_id | PK id; UQ user_id; FK users |
| cart_items | id, cart_id, book_id, quantity int, selected boolean (mặc định true), observed_price bigint | PK id; UQ (cart_id, book_id); CK quantity > 0; **index cart_id**; `observed_price` (CK ≥ 0, nullable) là giá khách đã thấy lúc thêm/cập nhật dòng, dùng để cảnh báo "giá đã thay đổi" (M01); thêm ở migration `20261110000001` |
| cart_merges | user_id, request_key uuid, fingerprint text, guest_hash text, adjustments jsonb | PK (user_id, request_key); FK user_id → users (cascade); UQ guest_hash; NN fingerprint, adjustments. Ghi cùng transaction với việc gộp giỏ guest vào giỏ member (G05) để gộp idempotent: gửi lại cùng `request_key` trả lại `adjustments` cũ; token guest đã dùng không phát lại được dù xóa Redis lỗi sau commit. Không có `created_at`; chỉ BE dùng, RLS bật |

**coupons**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| code | varchar(30) | UQ, NN, CK chữ hoa |
| description | text | |
| discount_type | discount_type | NN |
| discount_value | bigint | NN, CK > 0; nếu `percent` thì ≤ 100 |
| max_discount | bigint | CK ≥ 0; trần giảm khi giảm theo phần trăm |
| min_order_amount | bigint | NN, mặc định 0 |
| payment_method | payment_method | Null = áp dụng mọi phương thức |
| starts_at | timestamptz | NN |
| ends_at | timestamptz | NN, CK > starts_at |
| usage_limit | int | CK > 0; null = không giới hạn |
| per_user_limit | int | NN, mặc định 1, CK > 0 |
| used_count | int | NN, mặc định 0, CK ≤ usage_limit |
| is_active | boolean | NN, mặc định true |
| created_by | uuid | FK users (admin) |

**orders**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| code | varchar(20) | UQ, NN; tự sinh dạng `DH{YYMMDD}{6 số}` |
| user_id | uuid | FK users; **null = đơn guest** |
| guest_email | citext | Email nhận thông báo của guest (NN khi `user_id` null) |
| status | order_status | NN; index (status, created_at); trạng thái đầu do trigger `trg_orders_init_status` chọn theo `payment_method` (banking → `pending_payment`, COD → `pending_confirmation`; truyền giá trị khác thì lỗi) |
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
| coupon_id | uuid | FK coupons; guest luôn null |
| coupon_code | varchar(30) | Chụp lại mã đã dùng |
| paid_at | timestamptz | Banking: lúc webhook OK; COD: lúc giao xong |
| confirmed_at | timestamptz | |
| shipped_at | timestamptz | |
| refused_at | timestamptz | Lúc vào `delivery_refused` |
| delivered_at | timestamptz | |
| completed_at | timestamptz | |
| cancelled_at | timestamptz | Chỉ dùng khi banking hết hạn |
| returned_at | timestamptz | Lúc đơn thành `returned` (trả hàng được duyệt hoặc không nhận hàng quá hạn) |

CHECK `ck_orders_method_status`: COD không bao giờ ở `pending_payment`/`cancelled`; banking không bao giờ ở `pending_confirmation`. CHECK `ck_orders_guest`: `user_id` null thì bắt buộc `payment_method = 'banking'`, có `guest_email` không rỗng, không có `coupon_id` (`recipient_phone` vốn đã NN). Các UQ tham chiếu `(id, payment_method, total_amount)`, `(id, code)`, `(id, user_id)` phục vụ FK ghép từ `payments`, `coupon_usages`, `complaints`, `return_requests`. CHECK `ck_orders_coupon`: `coupon_id` và `coupon_code` cùng null hoặc cùng có; `discount_amount > 0` thì phải có coupon. UQ một phần `idempotency_key` WHERE `user_id` IS NULL. Index một phần `orders(refused_at)` WHERE `delivery_refused` (job S08) và `orders(delivered_at)` WHERE `delivered` (job S09). Trigger `trg_orders_guard_status` (mục 4.9).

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
| order_id | uuid | UQ, NN; FK ghép `(order_id, user_id)` → `orders(id, user_id)` (chỉ ghi lượt dùng cho đúng chủ đơn) |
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
| gateway_transaction_id | varchar(100) | Banking: ID giao dịch từ Sepay (đối soát); UQ |

FK ghép `(order_id, method, amount)` → `orders(id, payment_method, total_amount)` và `(order_id, transfer_ref)` → `orders(id, code)`: `payments` luôn khớp phương thức, số tiền và mã đơn gốc. CHECK `ck_payments_method_details`: banking bắt buộc có `transfer_ref`, `qr_code_url`, `expires_at > created_at`; COD thì các cột QR/webhook/gateway phải null và không được `expired`. CHECK `ck_payments_paid_details`: `success`/`refunded` phải có `paid_at` (banking thêm `webhook_received_at` và `gateway_transaction_id`). Index một phần `payments(expires_at)` WHERE banking và `status in ('pending', 'failed')`. Banking `failed` → `pending` (thanh toán lại) không bị schema chặn; backend chỉ cho khi chưa quá `expires_at`.

**return_requests**

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| order_id | uuid | FK orders, NN |
| user_id | uuid | FK users, NN; FK ghép `(order_id, user_id)` → `orders(id, user_id)` (chỉ chủ đơn mới tạo yêu cầu) |
| reason | text | NN |
| image_urls | text[] | Ảnh minh chứng |
| seal_confirmed | boolean | NN, CK = true; khách cam kết chưa bóc seal |
| status | return_status | NN, mặc định `requested` |
| refund_amount | bigint | CK ≥ 0; tính khi admin duyệt; bắt buộc NN khi `approved`/`completed` |
| admin_note | text | |
| reviewed_by | uuid | FK users (admin) |
| reviewed_at | timestamptz | |
| bank_name | varchar(100) | Null cho tới khi khách điền form hoàn tiền (sau khi admin duyệt) |
| bank_account_number | varchar(30) | Như trên; ba cột bank phải cùng null hoặc cùng có giá trị |
| bank_account_name | varchar(100) | Như trên |
| refund_transferred_at | timestamptz | Lúc hoàn tiền xong (khách điền form); NN khi `completed` |
| refund_transfer_note | text | Ghi chú đối soát (tùy chọn) |

UQ `order_id`: mỗi đơn chỉ một yêu cầu trả hàng (trả toàn bộ đơn nên không có bảng chi tiết sách trả). Trigger `trg_return_requests_guard_insert` chỉ cho tạo với trạng thái `requested` khi đơn đang `delivered`. Trigger `trg_return_requests_guard_update` giữ nguyên `order_id`/`user_id` và chỉ cho `requested` → `approved` hoặc `rejected`, `approved` → `completed`; `rejected`/`completed` là trạng thái cuối. Cập nhật cùng trạng thái được phép nhưng vẫn phải thỏa các CHECK. Đồng bộ trạng thái đơn, payment, kho và số tiền hoàn vẫn do service thực hiện trong cùng transaction.

**payment_webhook_events** (một dòng mỗi giao dịch Sepay, chống xử lý trùng và đối soát)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | bigint | PK identity |
| gateway_transaction_id | varchar(100) | NN, UQ; không rỗng, không có khoảng trắng ở hai đầu |
| transfer_ref | varchar(50) | Nội dung chuyển khoản nhận được |
| amount | bigint | NN, CK ≥ 0; số tiền thực nhận |
| order_id | uuid | FK orders (null nếu không khớp đơn) |
| result | varchar(20) | NN, CHECK chỉ nhận matched, underpaid, overpaid, late, unmatched; kết quả ban đầu được giữ nguyên khi webhook gửi lại |
| payload | jsonb | NN; nội dung webhook gốc |
| received_at | timestamptz | NN, mặc định now() |
| last_received_at | timestamptz | NN, mặc định now(); ≥ received_at; thời điểm nhận gần nhất |
| receipt_count | int | NN, mặc định 1, CK > 0; tổng số lần nhận, gồm lần đầu |

Ghi qua `record_payment_webhook_event(gateway_transaction_id, transfer_ref, amount, order_id, result, payload)`, trả về `(event_id, is_new)`. `INSERT ... ON CONFLICT DO UPDATE` tăng bộ đếm nguyên tử khi trùng ID, không thay số tiền, payload, liên kết đơn hoặc kết quả ban đầu. `is_new = false` thì handler bỏ qua xử lý nghiệp vụ; lần nhận lại không tạo dòng sự kiện mới. Đây là nhật ký theo giao dịch, không lưu từng payload gửi lại.

### 4.6 Nhóm 4: nội dung và khiếu nại

**blog_posts** (bài biên tập của Admin; nội dung cảm nhận khách hàng tiếp tục nằm ở `reviews`)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| author_id | uuid | FK users, NN; tác giả biên tập |
| title, slug | varchar(200), varchar(220) | NN; slug UQ |
| excerpt | text | Tóm tắt, tùy chọn |
| content | text | NN; nội dung bài |
| cover_image_url | text | Ảnh bìa, tùy chọn |
| topic | varchar(100) | Chủ đề blog; độc lập với `categories` của sách |
| tags | text[] | Thẻ tìm kiếm, mặc định rỗng |
| status | blog_post_status | draft / published / archived; mặc định draft |
| is_featured | boolean | NN, mặc định false |
| view_count | bigint | NN, mặc định 0; dùng xếp “popular” theo lượt xem |
| published_at | timestamptz | Bắt buộc khi status là published |

**saved_articles** (bài blog đã lưu của Member; không phải lưu sách mua sau)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| user_id, post_id | uuid | PK ghép; FK users và blog_posts, xóa cascade |
| created_at | timestamptz | NN, mặc định now() |

**static_pages** (About, FAQ, chính sách và trang tĩnh khác)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| slug | varchar(100) | NN, UQ |
| title, content | varchar(200), text | NN |
| updated_by | uuid | FK users, nullable; Admin cập nhật gần nhất |

**contact_messages** (form liên hệ từ Guest hoặc Member; Admin nhận và phản hồi)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK users, nullable để hỗ trợ Guest |
| access_token_hash | text | NN, UQ; hash token Guest nhận để xem phản hồi; token gốc không lưu |
| name, email | varchar(100), citext | NN |
| phone | varchar(15) | Tùy chọn |
| subject, message | varchar(200), text | NN |
| status | contact_message_status | NN, mặc định `new` |
| admin_reply | text | Nội dung trả lời, nullable; chỉ hiển thị trong hệ thống |
| replied_by, replied_at | uuid, timestamptz | Admin và thời điểm phản hồi; cùng null hoặc cùng có giá trị với `admin_reply` |

**newsletter_subscribers** (đăng ký và hủy đăng ký không cần email xác nhận)

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| id | uuid | PK |
| email | citext | NN, UQ; đăng ký lại cập nhật cùng bản ghi |
| status | newsletter_status | NN, mặc định `active`; `active` / `unsubscribed` |
| unsubscribe_token_hash | text | NN, UQ; chỉ lưu hash token dùng cho API hủy đăng ký |
| subscribed_at, unsubscribed_at | timestamptz | Thời điểm đăng ký và hủy; trạng thái được CHECK nhất quán |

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
| order_id | uuid | Nullable; FK ghép `(order_id, user_id)` → `orders(id, user_id)` (chỉ khiếu nại đơn của chính mình) |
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
| refused_restock_days | 7 | Số ngày từ `delivery_refused` đến khi tự `returned` và hàng về kho |

> Đã bỏ `topup_min`, `topup_max` (không còn ví ảo).

### 4.8 Quan hệ chính

| Quan hệ | Loại | Ghi chú |
|---|---|---|
| users – addresses | 1–n | Một địa chỉ mặc định mỗi người |
| users – user_bank_accounts, orders, reviews, complaints | 1–n | Đơn guest có `user_id` null |
| users – carts | 1–1 | |
| users – cart_merges | 1–n | Nhật ký gộp giỏ guest, chống phát lại |
| books – authors / categories | n–n | Qua book_authors, book_categories |
| books – publishers | n–1 | |
| orders – order_items – books | 1–n–1 | order_items giữ bản chụp tên, giá |
| orders – payment_webhook_events | 1–n | Mỗi giao dịch Sepay một dòng; đếm lần gửi lại bằng receipt_count; `order_id` null nếu không khớp đơn |
| orders – payments | 1–1 | Mỗi đơn đúng một bản ghi thanh toán (`payments.order_id` UQ) |
| orders – coupons | n–1 | Cộng với coupon_usages để đếm lượt |
| orders – return_requests | 1–1 | Trả toàn bộ đơn, mỗi đơn tối đa một yêu cầu |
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
  - `return_requests(user_id)` (`order_id` đã UQ nên không cần index riêng)
  - `orders(refused_at)` một phần, `orders(delivered_at)` một phần (job S08, S09)
  - `payments(expires_at)` một phần cho banking `pending`/`failed`
  - `payment_webhook_events(order_id)`
- **Chống trùng:** `orders(user_id, idempotency_key)` và `orders(idempotency_key)` cho đơn guest (`uq_orders_guest_idempotency`), `users.email` (chỉ tài khoản chưa xóa), `coupon_usages.order_id`, `reviews(user_id, book_id)`, một địa chỉ mặc định mỗi người, mỗi đơn một yêu cầu trả hàng (`return_requests.order_id` UQ), `payments.transfer_ref` (UQ), `payment_webhook_events.gateway_transaction_id` (UQ), `cart_merges.guest_hash` (UQ), chứng từ kho (`uq_stock_movements_ref`: không cộng/trừ kho hai lần cho cùng đơn).
- **Nội dung:** `blog_posts.slug` và `static_pages.slug` là duy nhất; `saved_articles(user_id, post_id)` ngăn lưu trùng; email newsletter duy nhất và token hủy chỉ lưu dưới dạng hash. Khi đăng ký lại sau khi hủy, cập nhật bản ghi cũ và cấp token mới.
- **Ràng buộc V2 mới:** `orders.discount_amount <= orders.subtotal`; `ck_orders_coupon` (coupon_id/coupon_code đi cùng nhau, có giảm giá thì có coupon); `stock_movements` kiểm tra dấu số lượng theo loại; `complaints` và `coupon_usages` chỉ gắn với đơn của chính chủ (FK ghép `(order_id, user_id)`).
- **Trigger chuyển trạng thái đơn:** `trg_orders_guard_status` chỉ cho các bước ở bảng 3.1 (`completed`, `returned`, `cancelled` là trạng thái cuối; không sang `completed` khi còn yêu cầu trả hàng `requested`/`approved`). `trg_return_requests_guard_insert` khóa dòng đơn (`FOR SHARE`) và chỉ cho tạo yêu cầu khi đơn `delivered`, nên không thể đồng thời `completed`.
- **Trigger khởi tạo đơn:** `trg_orders_init_status` (BEFORE INSERT) gán trạng thái đầu theo phương thức thanh toán và từ chối giá trị không khớp.
- **Trigger phiếu trả hàng:** chỉ khởi tạo `requested`; `trg_return_requests_guard_update` chặn nhảy bước/mở lại trạng thái cuối và đổi chủ đơn/chứng từ (mục 4.5).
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
| Thay phương thức thanh toán mock bằng tài khoản ngân hàng nhận hoàn | `user_bank_accounts` để autofill form hoàn tiền |
| Phí vận chuyển cố định 30.000đ | `system_settings.shipping_fee` |
| **Bỏ ví tiền ảo** — dùng Internet Banking QR qua Sepay | Bỏ `wallets`, `wallet_transactions`, enum `wallet_tx_type`, trigger tạo ví; bỏ M17 |
| Thanh toán bằng COD hoặc banking (QR Sepay). QR hết hạn 10 phút → BullMQ delayed job tự hủy | Thêm `pending_payment`, `confirmed` vào `order_status`; thêm cột Sepay vào `payments` |
| **Không cho phép hủy đơn thủ công** | `cancelled` chỉ xảy ra khi banking hết hạn (S07); bỏ M07; bỏ `cancel_reason`, `cancelled_by` khỏi `orders` |
| COD khởi đầu `pending_confirmation`; Banking sau webhook khởi đầu `confirmed` | Luồng trạng thái mục 3.1 |
| Trả hàng toàn bộ đơn (không tách sách), mỗi đơn một yêu cầu; khách không điền STK thì cửa hàng không chịu thiệt | Bỏ `return_request_items`; `refund_amount = subtotal - discount_amount` |
| Trả hàng: admin duyệt trước, khách điền STK sau, hoàn mô phỏng (không hoàn phí ship) | Cột bank trong `return_requests` nullable; thêm `seal_confirmed`; bỏ hoàn ví |
| Vận chuyển chỉ mô phỏng; thêm `delivery_refused` cho khách cố ý không nhận hàng, sau 7 ngày tự `returned` và hàng về kho | Enum `order_status`, `refused_restock_days`, `stock_movement_type = refused_return` |
| Guest đặt hàng: chỉ banking, không coupon, bắt buộc SĐT + email, chỉ tra cứu bằng mã đơn + email hoặc `trackingToken`, không hoàn tiền | `orders.user_id` nullable, `guest_email`, CHECK `ck_orders_guest` |
| Giao dịch `failed` được thanh toán lại trong 10 phút | `payments` `failed` → `pending`, không gia hạn `expires_at` |
| Không hủy đơn kể cả guest, kể cả trả trước hay sau; popup xác nhận lúc đặt | M03 |
| Doanh thu chỉ tính đơn `completed` | A08 |
| `sold_count` tăng khi đơn chuyển `delivered` (service layer, không giảm khi trả) | Ghi chú ở `books.sold_count` |
| Rút gọn khiếu nại, sách, đơn, người dùng | Bỏ `complaint_messages`, `complaints.assigned_to`, `users.failed_login_count`, `isbn`; `stock` thay `stock_on_hand` |
| Bỏ thông báo trong ứng dụng; gợi ý làm sau bằng code JS | Bỏ `notifications`, `book_view_events`, `user_interest_scores`, `book_trending` |
| Quản lý schema bằng migration | Mục 7 |
| Admin xem và chuyển mọi trạng thái đơn; phản hồi khiếu nại gửi email | Mục 2.5, A06 |
| Chọn CommonJS cho backend NestJS | Giữ mặc định của `nest new` |

## 7. Migration

Schema nằm trong [supabase/migrations/](../supabase/migrations/): 7 file migration gốc chứa toàn bộ thiết kế V2, cộng các migration bổ sung cho gộp giỏ guest và blog/content. Khi khởi chạy lần đầu database được tạo từ toàn bộ file:

| File | Nội dung V2 |
|---|---|
| `20261018100001_init_extensions_enums` | Extension, hàm `f_unaccent`, `set_updated_at`, sequence; các enum V2 chuẩn (`payment_method`: cod, banking; `payment_status`: pending, success, failed, expired, refunded; `order_status`: có `pending_payment`, `confirmed`, `delivery_refused`; `stock_movement_type`: có `refused_return`) |
| `20261018100002_users` | `users`, `addresses`, `user_bank_accounts` (đã bỏ bảng `wallets`, trigger ví và `saved_payment_methods`) |
| `20261018100003_catalog_inventory` | `categories`, `authors`, `publishers`, `books`, liên kết, ảnh, favorites, nhập kho, biến động kho (CK dấu số lượng, UQ chống ghi kho trùng); CK ≥ 0 cho các cột đếm của `books` |
| `20261018100004_cart_orders_payments` | `carts`, `cart_items` (kèm index), `coupons`, `orders` (bỏ `cancelled_by`, `cancel_reason`, thêm check discount và `ck_orders_coupon`, guest: `user_id` nullable + `guest_email` + `ck_orders_guest`, `refused_at`, `returned_at`, index cho job S08/S09), `coupon_usages` (FK ghép chủ đơn), `order_items`, `order_status_history`, `payments` (bổ sung cột QR/Sepay), `payment_webhook_events`, `return_requests` (STK hoàn tiền nullable, `seal_confirmed`, một yêu cầu mỗi đơn); trigger chặn chuyển trạng thái sai và tạo yêu cầu trả khi đơn không `delivered` |
| `20261018100005_reviews_complaints` | `reviews` (kèm trigger rating), `complaints` (FK ghép chủ đơn) |
| `20261018100006_system_triggers_rls` | `audit_logs`, `system_settings`, trigger `updated_at`, bật RLS |
| `20261018100007_seed_system_settings` | Cấu hình hệ thống ban đầu (`return_window_days`, `shipping_fee`, `low_stock_threshold`, `banking_qr_ttl_minutes`, `refused_restock_days`) |
| `20261110000001_cart_merge` | Thêm `cart_items.observed_price`; bảng `cart_merges` (idempotent gộp giỏ guest vào giỏ member), bật RLS |
| `20261126000001_blog_content` | Thêm blog biên tập, bài đã lưu, trang tĩnh, liên hệ và newsletter |

Chạy lần đầu (trong thư mục `backend/`):

```powershell
npx supabase init                      # tạo supabase/config.toml, giữ nguyên thư mục migrations
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push                   # áp dụng toàn bộ migration lên Supabase
```

> **Quy tắc:** Sau khi đã `db push` lên môi trường dùng chung/production, bất kỳ thay đổi schema nào trong tương lai mới bắt buộc phải tạo file migration mới (`008...`) dùng `ALTER TABLE`.

## 8. Tiến độ API backend (01/12/2026)

Đây là ảnh chụp tiến độ code hiện tại, bổ sung cho đặc tả nghiệp vụ và schema ở các mục trước. API dùng prefix `/api/v1`; danh sách route, DTO request/response, lỗi và ví dụ chi tiết nằm trong [API.md](API.md) và Swagger tại `/docs`.

| Module | Trạng thái | API/luồng đã có |
|---|---|---|
| System và Auth | Hoàn tất | Health/settings; đăng ký, xác thực OTP, đăng nhập, refresh/logout, hồ sơ đang đăng nhập; cổng Auth Admin riêng |
| Catalog public | Hoàn tất | 18 GET cho home, gợi ý tìm kiếm, gợi ý sách, sách, facets, danh mục, tác giả, nhà xuất bản và review đã duyệt |
| Catalog Admin | Hoàn tất | CRUD sách, danh mục, tác giả, nhà xuất bản, lookups và upload ảnh sách |
| Cart | Hoàn tất | 7 API giỏ hàng Guest/Member, cập nhật/xóa, merge và áp dụng coupon |
| Checkout & Order | Hoàn tất phần quote/đặt/tra cứu | 5 route gồm payment methods, quote, tạo đơn, confirmation và tra cứu đơn Guest; QR banking được tạo với `expiresAt` |
| Member | Hoàn tất 30 API | Hồ sơ, địa chỉ, ngân hàng, đơn, favorites, review, complaints, trả hàng/hoàn tiền, lịch sử giao dịch và upload ảnh |
| Admin nghiệp vụ | Hoàn tất | Quản lý users/customers, orders, reviews, inventory/import, coupons, reports, complaints/returns, audit/settings, dashboard/search |
| Blog & Content | Hoàn tất 28 API chính | Blog public và Admin CMS, trang About/FAQ/chính sách, contact, newsletter và bài blog đã lưu; reply contact được xem trong hệ thống, không gửi email |

### 8.1 Review: luồng API và trường dữ liệu

- Member gửi review bằng `POST /books/{bookId}/reviews`, trong đó `bookId` là UUID. Body: `rating` bắt buộc từ 1–5; `title?`, `content?`, `imageUrls?` tùy chọn (tối đa 5 ảnh). Ảnh phải thuộc bucket/thư mục của chính Member.
- Review được tạo ở trạng thái `pending`. Không bắt buộc đã mua; `is_verified_purchase` được chụp theo đơn `delivered`/`completed` của chính người đó có chứa sách.
- `unique (user_id, book_id)` giới hạn một review mỗi Member/sách kể cả khi review đã bị từ chối. Không có API sửa/xóa.
- Member đọc danh sách tại `GET /users/me/reviews` (có lọc status/sort) và chi tiết tại `GET /users/me/reviews/{id}`; chi tiết gồm lý do từ chối.
- Admin xem thống kê/danh sách/chi tiết, duyệt hoặc từ chối qua `/admin/reviews`; từ chối cần lý do. Duyệt/từ chối được audit; từ chối gửi email `review-rejected`.
- Public đọc review `approved` toàn shop qua `GET /reviews`, hoặc theo sách qua `GET /books/{slug}/reviews`; có lọc số sao, có ảnh, đã mua và phân trang. Trigger tính lại `rating_avg`/`rating_count` chỉ từ review đã duyệt.

**Route review (đã dọn 03/12/2026):** route trùng `POST /books/:slug/reviews` của ContentModule đã gỡ. Khi còn, nó được nạp trước nên chặn luôn route Member (gửi bằng UUID sách nhận 404). `src/routes.spec.ts` chặn việc khai báo trùng route.

### 8.2 Blog, trang tĩnh, liên hệ và newsletter

| API | Trường dữ liệu chính | Nghiệp vụ |
|---|---|---|
| `POST /admin/blog/posts`, `PATCH /admin/blog/posts/{id}` | `title`, `slug`, `content`; tùy chọn `excerpt`, `coverImageUrl`, `topic`, `tags[]`, `status`, `isFeatured` | Admin tạo/cập nhật bài; status draft/published/archived. HTML được làm sạch khi lưu và khi đọc công khai. Xem công khai qua `GET /blog/posts`, `/featured`, `/popular`, `/{slug}`; lượt xem ghi bằng `POST /blog/posts/{slug}/view` |
| `POST /admin/pages`, `PATCH /admin/pages/{id}` | `slug`, `title`, `content` | Admin cập nhật trang About/FAQ/chính sách; Guest đọc `GET /pages/{slug}` |
| `POST /contact` | `name`, `email`, `subject`, `message`; `phone?` | Guest/Member gửi; Guest nhận token tra cứu, Member xem trong tài khoản |
| `POST /admin/contact-messages/{id}/reply` | `reply` | Lưu phản hồi để người gửi xem trong hệ thống; không gửi email. Tin `closed` phải mở lại trước. `replied` ⇒ có `admin_reply`; `new`/`in_progress` ⇒ chưa có |
| `POST /newsletter/subscribe` | `email` | Đăng ký ngay, không gửi email xác nhận; trả token hủy |
| `POST /newsletter/unsubscribe` | `token` | Hủy đăng ký; DB chỉ lưu hash token |
| `/me/saved-articles` | `postId` trên POST/DELETE; `page`, `limit` trên GET | Member lưu bài blog; đây không phải tính năng lưu sách mua sau |

### 8.3 API và tác vụ còn lại

| Hạng mục | Trạng thái / việc còn thiếu |
|---|---|
| Webhook SePay | Chưa có route nhận webhook, xác thực chữ ký và áp dụng kết quả giao dịch vào `payments`/`orders`. Để cuối theo quyết định nhóm |
| S07 — hết hạn QR | Đã có (03/12/2026), bật bằng `ORDER_JOBS_ENABLED`. Làm bằng quét định kỳ 30 giây thay cho một delayed job mỗi đơn: sống qua khởi động lại và Redis khác nhau; đơn có thể hủy trễ tối đa 30 giây, thanh toán vẫn tự kiểm tra `expires_at` |
| S08 — không nhận hàng | Đã có (03/12/2026), cùng lượt quét |
| S09 — tự hoàn tất | Đã có (03/12/2026), cùng lượt quét |
| Thanh toán lại | Đã có (03/12/2026): `POST /orders/{orderNumber}/retry-payment` chuyển `failed → pending` trước `expires_at` |
| Gợi ý (M15/S05) | Đã có (03/12/2026): `GET /recommendations`; chỉ dùng mua và yêu thích, không dùng lượt xem |
| Tính năng ngoài phạm vi hiện tại | Thông báo trong ứng dụng, wishlist mở rộng/lưu sách mua sau, 2FA/Google Login, đọc thử và book requests không triển khai |

Như vậy, backend đã hoàn tất phần lớn API nghiệp vụ và các màn quản trị. Phần lớn còn lại nằm ở xử lý thanh toán thực nhận (webhook).
