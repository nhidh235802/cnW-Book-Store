# Hợp đồng dữ liệu FE ↔ BE

Mô tả **dữ liệu JSON** mà API trả về / nhận vào, viết bằng TypeScript để FE hình dung kiểu hiển thị. Nguồn: [dbV2.md](docs/dbV2.md), [supabase/migrations/](supabase/migrations/), entity ở [src/entities/](src/entities/).

> Đây là hợp đồng dữ liệu (shape), chưa phải danh sách endpoint. Base URL `/api/v1` (admin: `/api/v1/admin`). Xem [docs/API.md](docs/API.md). Các shape "màn hình" (mục 4–10) là gợi ý để BE làm DTO; entity thô (bảng ở mục 11) không trả nguyên ra FE. Shape chỉ liệt kê field UI cần; cột DB nội bộ (`reviewedBy`, `createdBy`, `cart_merges`…) cố ý không trả; riêng endpoint admin có thêm `reviewedAt`, `refundTransferNote`, `userAgent`, `actorId` (xem mục 7, 10). Shape admin ở mục 7 và 10 mô tả đúng response thật của `src/admin/` (chưa nêu ở đây: GET `/admin/reviews|complaints` có `.../stats`, khiếu nại và review admin trả `user`/`book`/`order` lồng nhau). Tên field nhận tiền hoàn giữ theo cột DB (`bankAccountNumber`, `bankAccountName`) nên khác `BankAccount.accountNumber`/`accountName`; FE tự map khi autofill.

## 1. Quy ước chung

**Cập nhật Member 15/11/2026:** 30 route đã triển khai được liệt kê tại [API.md mục 5.18](docs/API.md#518-member--30-api-mới-15112026). Request/response chính xác xem Swagger và `src/member/member.dto.ts`, `src/member/member.views.ts`; các shape màn hình bên dưới vẫn là gợi ý khi có khác biệt. Đơn Member dùng `orderId`/`orderNumber` như Checkout, chi tiết có `timeline`, `canComplete`, `canRequestReturn`, `needsRefundForm`. Danh sách và chi tiết review của chính mình không lặp object `author` (lấy từ `/auth/me`). Danh sách yêu thích trả `{bookId,createdAt,book}`. POST review truyền bookId trên path, không gửi lại trong body. Ảnh minh chứng gửi vào là đường dẫn private từ API upload; ảnh trả về từ GET chi tiết là signed URL 30 phút, không dùng làm input tạo phiếu.

| Loại | Kiểu JSON | Ví dụ | Hiển thị |
|---|---|---|---|
| ID (uuid) | `string` | `"3f2b…"` | Không hiển thị, chỉ dùng làm key / link |
| ID log (bigint identity) | `string` | `"105"` | Chỉ có ở lịch sử đơn, nhật ký, kho |
| Tiền VND | `number` (nguyên, không lẻ) | `125000` | `125.000 ₫` (`Intl.NumberFormat('vi-VN')`) |
| Thời gian | `string` ISO 8601 UTC | `"2026-10-25T03:00:00.000Z"` | Đổi sang giờ VN (UTC+7) khi hiển thị |
| Ngày (không giờ) | `string` `YYYY-MM-DD` | `"1999-05-20"` | `20/05/1999` |
| Có thể trống | `T \| null` | `salePrice: null` | Ẩn phần tử hoặc hiện "—" |
| Điểm sao | `number` 0–5, 2 số lẻ | `4.35` | Làm tròn 1 số lẻ khi hiển thị |
| Mảng ảnh | `string[]` (URL) | `["https://…"]` | Rỗng/`null` = không có ảnh |
| Phân trang | `PagedResponse<T>` (mục 2) | | |

- Tên field dùng **camelCase** (khác tên cột DB là snake_case).
- Mọi `createdAt`/`updatedAt` có ở hầu hết entity; không lặp lại ở từng bảng dưới đây khi không cần.
- Không bao giờ trả về: `passwordHash`, `lockedUntil` cho người khác, `payload` webhook, `audit_logs` cho non-admin.
- Giá hiển thị của sách = `salePrice ?? price`; nếu `salePrice != null` thì gạch giá `price` và hiện % giảm = `round((1 - salePrice/price) * 100)`.

## 2. Kiểu dùng chung

```ts
type Uuid = string;
type IsoDateTime = string; // 2026-10-25T03:00:00.000Z
type IsoDate = string;     // 2026-10-25
type Vnd = number;         // nguyên, >= 0

/** Mọi phản hồi thành công bọc trong { data }; danh sách phân trang có thêm meta. */
interface ApiResponse<T> { data: T }
interface PagedResponse<T> {
  data: T[];
  meta: {
    page: number;       // bắt đầu từ 1
    limit: number;
    total: number;      // tổng số bản ghi
    totalPages: number;
  };
}

/** Phản hồi lỗi (mọi API). Dữ liệu sai → HTTP 422 + details. */
interface ApiError {
  error: {
    code: string;       // danh sách đầy đủ: docs/API.md mục 6 (VALIDATION_ERROR, INVALID_CREDENTIALS, INVALID_OTP, OTP_EXPIRED, INVALID_REFRESH_TOKEN, EMAIL_NOT_VERIFIED, ACCOUNT_LOCKED, ADMIN_ONLY, CUSTOMER_ONLY, …)
    message: string;
    details?: { field: string; message: string }[];
  };
}
```

## 3. Enum (giá trị chuỗi gửi qua API)

```ts
type UserRole = 'user' | 'admin';
type UserStatus = 'unverified' | 'active' | 'locked';
type PaymentMethod = 'cod' | 'banking';
type PaymentStatus = 'pending' | 'success' | 'failed' | 'expired' | 'refunded';
type BookStatus = 'active' | 'hidden' | 'discontinued';
type ContentStatus = 'pending' | 'approved' | 'rejected';          // review
type DiscountType = 'percent' | 'fixed';
type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'completed';
type ComplaintType = 'order' | 'product' | 'payment' | 'service' | 'other';
type ComplaintStatus = 'new' | 'in_progress' | 'resolved' | 'rejected';
type ActorType = 'user' | 'admin' | 'system';
type StockMovementType =
  | 'import' | 'sale' | 'cancel_release' | 'return' | 'refused_return' | 'adjustment';

type OrderStatus =
  | 'pending_payment'      // banking, chờ chuyển khoản (QR 10 phút)
  | 'pending_confirmation' // COD, chờ admin xác nhận
  | 'confirmed'
  | 'shipping'
  | 'delivery_refused'     // khách không nhận
  | 'delivered'
  | 'completed'
  | 'cancelled'            // chỉ khi QR banking hết hạn
  | 'returned';
```

Nhãn tiếng Việt gợi ý cho FE:

| Enum | Giá trị → nhãn |
|---|---|
| `OrderStatus` | pending_payment → Chờ thanh toán · pending_confirmation → Chờ xác nhận · confirmed → Đã xác nhận · shipping → Đang giao · delivery_refused → Không nhận hàng · delivered → Đã giao · completed → Hoàn tất · cancelled → Đã hủy · returned → Đã trả hàng |
| `PaymentStatus` | pending → Chờ thanh toán · success → Đã thanh toán · failed → Thất bại (thanh toán lại) · expired → Hết hạn · refunded → Đã hoàn tiền |
| `PaymentMethod` | cod → Thanh toán khi nhận hàng · banking → Chuyển khoản QR |
| `BookStatus` | active → Đang bán · hidden → Ẩn · discontinued → Ngừng kinh doanh |
| `ReturnStatus` | requested → Chờ duyệt · approved → Đã duyệt, chờ điền STK · rejected → Từ chối · completed → Đã hoàn tiền |
| `ComplaintStatus` | new → Mới · in_progress → Đang xử lý · resolved → Đã giải quyết · rejected → Từ chối |
| `ContentStatus` | pending → Chờ duyệt · approved → Đã duyệt · rejected → Bị từ chối |

Luồng trạng thái đơn (để vẽ timeline): xem [dbV2.md mục 3](docs/dbV2.md).

## 4. Người dùng và tài khoản

```ts
interface UserProfile {          // GET hồ sơ của chính mình
  id: Uuid;
  email: string;
  fullName: string;              // tối đa 100 ký tự
  phone: string | null;          // tối đa 15
  avatarUrl: string | null;
  birthDate: IsoDate | null;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

interface Address {              // sổ địa chỉ, tối đa 10/người, đúng 1 mặc định
  id: Uuid;
  label: string | null;          // "Nhà", "Cơ quan"; tối đa 30
  recipientName: string;
  phone: string;
  addressLine: string;           // một dòng, tối đa 500
  isDefault: boolean;
}

interface BankAccount {          // tài khoản nhận hoàn tiền (autofill form hoàn tiền)
  id: Uuid;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

// --- Auth ---
interface RegisterRequest { fullName: string; email: string; password: string; confirmPassword: string } // mật khẩu >= 8, có chữ và số
interface VerifyOtpRequest { email: string; otp: string }        // 6 số
interface LoginRequest { email: string; password: string }
interface AuthResponse { accessToken: string; user: UserProfile } // refresh token ở cookie HttpOnly
interface ChangePasswordRequest { oldPassword: string; newPassword: string }
interface ResetPasswordRequest { email: string; otp: string; newPassword: string }
```

### Đăng nhập admin và quản lý người dùng (admin)

```ts
// POST /admin/auth/login  (body LoginRequest) -> AuthResponse; 403 { error: { code: 'ADMIN_ONLY' } } nếu không phải admin
// POST /auth/login không nhận admin: 403 { error: { code: 'CUSTOMER_ONLY' } }
// POST /admin/auth/refresh, POST /admin/auth/logout   (cookie riêng: admin_refresh_token)
// Lỗi đăng nhập đáng chú ý: 403 error.code = 'EMAIL_NOT_VERIFIED' -> chuyển sang bước nhập OTP;
//                           403 error.code = 'ACCOUNT_LOCKED'; 429 khi sai mật khẩu 5 lần (khóa 15 phút)

interface AdminUserRow extends UserProfile { lastLoginAt: IsoDateTime | null }
interface AdminUserQuery {       // GET /admin/users
  keyword?: string;              // email hoặc họ tên
  role?: UserRole; status?: UserStatus;
  sort?: string;                 // created_desc | last_login_asc | email_asc | full_name_asc …
  page?: number; limit?: number; // limit <= 100
}                                // -> PagedResponse<AdminUserRow>
interface UpdateUserStatusRequest { status: 'active' | 'locked'; reason?: string } // PATCH /admin/users/:id/status
// Đổi role (PATCH /admin/users/:id/role) chỉ là API nội bộ của BE để tạo tài khoản admin; FE không dùng, không có shape.
```

## 5. Sách, danh mục, tác giả, NXB

```ts
interface CategoryNode {
  id: Uuid;
  parentId: Uuid | null;         // tối đa 2 cấp
  name: string;
  slug: string;
  sortOrder: number;
  children?: CategoryNode[];
}

interface AuthorBrief { id: Uuid; name: string; slug: string }
interface AuthorDetail extends AuthorBrief { bio: string | null; avatarUrl: string | null }
interface PublisherBrief { id: Uuid; name: string; slug: string }

/** Thẻ sách ở danh sách / tìm kiếm / trang chủ */
interface BookCard {
  id: Uuid;
  slug: string;
  title: string;
  coverUrl: string | null;
  authors: AuthorBrief[];        // theo sortOrder
  price: Vnd;                    // giá gốc (gạch nếu có salePrice)
  salePrice: Vnd | null;
  ratingAvg: number;             // 0–5
  ratingCount: number;
  favoriteCount: number;         // "số lượt yêu thích"
  stock: number;                 // 0 => nhãn "Hết hàng"
  inStock: boolean;              // stock > 0 (BE tính sẵn cho tiện)
  isFavorited?: boolean;         // chỉ có khi đã đăng nhập
}

/** Trang chi tiết sách */
interface BookDetail extends BookCard {
  description: string | null;
  images: { id: Uuid; url: string; sortOrder: number }[];
  categories: { id: Uuid; name: string; slug: string }[];
  publisher: PublisherBrief | null;
  pageCount: number | null;
  publishYear: number | null;
  language: string;              // "vi"
  status: BookStatus;
  viewCount: number;
  soldCount: number;
  related: BookCard[];           // sách tương tự
}

/** Query danh sách / tìm kiếm (trạng thái lọc nằm trên URL) */
interface BookListQuery {
  q?: string;                    // >= 2 ký tự, không phân biệt dấu
  categoryId?: Uuid; authorId?: Uuid; publisherId?: Uuid;
  minPrice?: Vnd; maxPrice?: Vnd;
  minRating?: number;            // 1–5
  inStock?: boolean;
  sort?: 'created_desc' | 'price_asc' | 'price_desc' | 'sold_desc' | 'rating_desc' | 'title_asc';
  page?: number; limit?: number;
}
```

## 6. Giỏ hàng, mã giảm giá, đặt hàng

```ts
/** Member lưu DB; Guest dùng localStorage hoặc Redis qua X-Cart-Token (API.md 5.7). */
interface CartItemView {
  id: Uuid;
  book: Pick<BookCard, 'id' | 'slug' | 'title' | 'coverUrl' | 'price' | 'salePrice' | 'stock'>;
  quantity: number;              // >= 1; có thể vượt stock nếu tồn giảm sau khi thêm
  selected: boolean;             // tick chọn để thanh toán
  warning?: 'price_changed' | 'out_of_stock' | 'insufficient_stock' | 'unavailable'; // price_changed: giá hiện tại ≠ cart_items.observed_price
}
interface CartView {
  cartToken?: string;            // chỉ khi cấp giỏ Guest lần đầu
  items: CartItemView[];
  selectedSubtotal: Vnd;         // tổng tiền các dòng selected
}
interface UpsertCartItemRequest { bookId: Uuid; quantity: number; selected?: boolean }
interface UpdateCartItemRequest { quantity?: number; selected?: boolean } // ít nhất 1 field
/** POST /cart/merge (member): header `Idempotency-Key` (UUID, bắt buộc) + CHỌN MỘT nguồn: header `X-Cart-Token` hoặc body { items } (1–500 dòng, localStorage).
 *  410 nếu giỏ guest hết hạn (7 ngày) hoặc đã gộp; 409 nếu cùng Idempotency-Key nhưng khác nguồn. */
interface MergeCartRequest { items?: { bookId: Uuid; quantity: number; selected?: boolean }[] }
interface MergeCartView extends CartView { // gộp giỏ guest idempotent theo request_key (bảng cart_merges): gửi lại trả đúng adjustments cũ
  adjustments: { bookId: Uuid; requested: number; accepted: number }[];
}

/** Áp mã (M02) */
interface ApplyCouponRequest { code: string; paymentMethod: PaymentMethod }
interface ApplyCouponResponse {
  code: string;
  discountAmount: Vnd;
  newTotal: Vnd;                 // subtotal - discount + shippingFee
}

/** Admin: mã giảm giá */
interface Coupon {
  id: Uuid;
  code: string;                  // CHỮ HOA, tối đa 30
  description: string | null;
  discountType: DiscountType;
  discountValue: number;         // percent: 1–100; fixed: VND
  maxDiscount: Vnd | null;       // trần khi percent
  minOrderAmount: Vnd;
  paymentMethod: PaymentMethod | null; // null = mọi phương thức
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  usageLimit: number | null;     // null = không giới hạn
  perUserLimit: number;
  usedCount: number;
  isActive: boolean;
}

/** Đặt hàng member (M03) */
interface CreateOrderRequest {
  addressId: Uuid;
  payment: { method: PaymentMethod };
  expectedTotal: Vnd;            // lấy từ quote; kiểm tra lại khi đặt
  couponCode?: string;
  note?: string;
  idempotencyKey: string;        // UUID v4, FE tự sinh mỗi lần bấm đặt (gửi lại cùng key + cùng nội dung → trả đơn cũ; khác nội dung → 409)
}
// Member: chỉ đặt các dòng selected trong giỏ (không gửi items); sau khi đặt, dòng selected bị xóa khỏi giỏ.
// POST /checkout/quote (cùng body, không cần addressId/idempotencyKey/expectedTotal/contact) -> { items, subtotal, shippingFee, discountAmount, totalAmount, currency: 'VND' }
// GET /payment-methods/available -> { code: PaymentMethod; name: string }[] (guest chỉ có banking)
/** Response POST /orders (201) và GET /orders/confirmation/:orderNumber — KHÔNG phải OrderDetail */
interface PlaceOrderResponse {
  orderId: Uuid; orderNumber: string;           // orderNumber = orders.code
  status: OrderStatus; method: PaymentMethod; paymentStatus: PaymentStatus;
  recipientName: string; recipientPhone: string; shippingAddress: string;
  items: { bookId: Uuid; title: string; coverUrl: string | null; quantity: number; unitPrice: Vnd; lineTotal: Vnd }[];
  subtotal: Vnd; discountAmount: Vnd; shippingFee: Vnd; totalAmount: Vnd;
  transferRef: string | null; qrCodeUrl: string | null; expiresAt: IsoDateTime | null;
  qrExpired: boolean;                           // true → qrCodeUrl = null
  trackingToken?: string;                       // chỉ guest, hạn 24 giờ; dùng ?token= ở trang xác nhận
}
// Guest tra cứu: POST /orders/track { orderNumber, email } -> { orderNumber, status, timeline: { status, at }[] } (sai thông tin → 404 chung)
/** Đặt hàng guest (G09): chỉ banking, không coupon */
interface CreateGuestOrderRequest {
  items?: { bookId: Uuid; quantity: number }[]; // hoặc header X-Cart-Token
  payment: { method: 'banking' };
  expectedTotal: Vnd;
  contact: { email: string; phone: string };
  shippingAddress: { recipientName: string; addressLine: string };
  note?: string;
  idempotencyKey: string;
}
```

## 7. Đơn hàng và thanh toán

```ts
/** Dòng trong danh sách đơn */
interface OrderSummary {
  id: Uuid;
  code: string;                  // "DH261025000123"
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: Vnd;
  itemCount: number;
  thumbnails: string[];          // vài ảnh bìa đầu
  createdAt: IsoDateTime;
  needsRepayment: boolean;       // banking failed còn hạn => badge "cần thanh toán lại"
  canRequestReturn: boolean;     // delivered && trong return_window_days && chưa có yêu cầu && đơn của member (guest luôn false)
  needsRefundForm: boolean;      // returnRequest.status === 'approved'
}

interface OrderItemView {
  id: Uuid;
  bookId: Uuid;
  title: string;                 // titleSnapshot
  coverUrl: string | null;       // coverSnapshot
  unitPrice: Vnd;                // giá lúc mua
  quantity: number;
  lineTotal: Vnd;                // unitPrice * quantity
}

interface OrderStatusEvent {     // dòng thời gian
  id: string;
  fromStatus: OrderStatus | null; // null = lúc tạo đơn
  toStatus: OrderStatus;
  actorType: ActorType;
  note: string | null;
  createdAt: IsoDateTime;
}

interface PaymentView {
  method: PaymentMethod;
  status: PaymentStatus;
  amount: Vnd;                   // số tiền phải trả
  paidAt: IsoDateTime | null;
  // chỉ banking:
  transferRef: string | null;    // nội dung chuyển khoản (= order.code)
  qrCodeUrl: string | null;      // URL ảnh QR VietQR/Sepay
  expiresAt: IsoDateTime | null; // đếm ngược 10 phút
}

interface OrderDetail {
  id: Uuid;
  code: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  recipientName: string;
  recipientPhone: string;
  shipAddressLine: string;
  note: string | null;
  items: OrderItemView[];
  subtotal: Vnd;
  discountAmount: Vnd;
  couponCode: string | null;
  shippingFee: Vnd;              // mặc định 30.000
  totalAmount: Vnd;              // subtotal - discountAmount + shippingFee
  payment: PaymentView;
  timeline: OrderStatusEvent[];
  // mốc thời gian (null = chưa tới bước đó)
  paidAt: IsoDateTime | null;
  confirmedAt: IsoDateTime | null;
  shippedAt: IsoDateTime | null;
  refusedAt: IsoDateTime | null;
  deliveredAt: IsoDateTime | null;
  completedAt: IsoDateTime | null;
  cancelledAt: IsoDateTime | null;
  returnedAt: IsoDateTime | null;
  returnRequest: ReturnRequestView | null;
  createdAt: IsoDateTime;
}

/** Admin lọc đơn */
interface AdminOrderQuery {      // GET /admin/orders
  status?: OrderStatus; paymentMethod?: PaymentMethod;
  q?: string;                    // mã đơn, tên/SĐT người nhận, email khách (hoặc guest_email)
  from?: IsoDate; to?: IsoDate;  // theo ngày tạo, giờ VN, tối đa 365 ngày
  sort?: string;                 // created_desc (mặc định) | created_asc | total_asc | total_desc
  page?: number; limit?: number;
}
/** Hàng danh sách admin — KHÔNG phải OrderSummary (không có thumbnails / needsRepayment / canRequestReturn / needsRefundForm) */
interface AdminOrderRow {
  id: Uuid; code: string; status: OrderStatus;
  paymentMethod: PaymentMethod; paymentStatus: PaymentStatus;
  customer: { userId: Uuid | null; fullName: string | null; email: string }; // userId null = đơn guest; email = user.email hoặc guestEmail
  recipientName: string;
  itemCount: number;             // tổng số lượng cuốn, không phải số dòng
  totalAmount: Vnd; createdAt: IsoDateTime;
}
/** GET /admin/orders/:id = AdminOrderRow + các field dưới (payment/returnRequest là object rút gọn) */
interface AdminOrderDetail extends AdminOrderRow {
  items: Omit<OrderItemView, 'id'>[];
  recipientPhone: string; shipAddressLine: string; note: string | null;
  subtotal: Vnd; discountAmount: Vnd; shippingFee: Vnd; couponCode: string | null;
  payment: { method: PaymentMethod; amount: Vnd; status: PaymentStatus; transferRef: string | null; qrCodeUrl: string | null;
             expiresAt: IsoDateTime | null; paidAt: IsoDateTime | null; gatewayTransactionId: string | null } | null;
  returnRequest: { id: Uuid; status: ReturnStatus; refundAmount: Vnd | null; createdAt: IsoDateTime } | null;
  paidAt: IsoDateTime | null; confirmedAt: IsoDateTime | null; shippedAt: IsoDateTime | null; refusedAt: IsoDateTime | null;
  deliveredAt: IsoDateTime | null; completedAt: IsoDateTime | null; cancelledAt: IsoDateTime | null; returnedAt: IsoDateTime | null;
}
// GET /admin/orders/:id/history -> (OrderStatusEvent & { actorId: Uuid | null; actorName: string | null })[]
// GET /admin/users/:id/orders (lịch sử đơn của khách, không có `customer`) và GET /admin/users/:id/stats -> { orderCount, completedCount, totalSpent (chỉ đơn completed), lastOrderAt }
/** Admin chỉ được chuyển các bước dưới đây (DB trigger chặn bước sai thứ tự).
 *  'confirmed' chỉ cho đơn COD (banking tự confirmed qua webhook); 'completed' bị chặn nếu còn yêu cầu trả hàng requested/approved.
 *  cancelled, returned do hệ thống / duyệt trả hàng, không đổi trực tiếp ở đây.
 *  PATCH /admin/orders/:id/status -> AdminOrderDetail. Đơn guest `delivered` tự sang `completed` trong cùng transaction. */
interface ChangeOrderStatusRequest {
  status: 'confirmed' | 'shipping' | 'delivery_refused' | 'delivered' | 'completed';
  note?: string;                 // <= 500, ghi vào lịch sử và email cho khách
}
/** GET /admin/orders/status-counts: đủ 9 trạng thái, kể cả 0 */
interface OrderStatusCounts { counts: Record<OrderStatus, number>; total: number }
```

## 8. Trả hàng, hoàn tiền, lịch sử giao dịch

```ts
interface CreateReturnRequest {
  orderId: Uuid;
  reason: string;
  imageUrls: string[];           // 1–5 đường dẫn private từ POST /uploads/support-evidence
  sealConfirmed: true;           // bắt buộc tick "chưa bóc seal"
}
interface ReturnRequestView {
  id: Uuid;
  orderId: Uuid;
  orderCode: string;
  status: ReturnStatus;
  reason: string;
  imageUrls: string[];
  refundAmount: Vnd | null;      // = subtotal - discount (không hoàn ship); có sau khi duyệt
  adminNote: string | null;
  // sau khi khách điền form hoàn tiền:
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  refundTransferredAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}
interface SubmitRefundInfoRequest {   // M19
  bankName: string; bankAccountNumber: string; bankAccountName: string;
  saveAsDefault?: boolean;       // lưu vào BankAccount
}

/** Lịch sử giao dịch = gộp payments + return_requests (không có bảng riêng) */
interface TransactionHistoryItem {
  kind: 'payment' | 'refund';
  orderId: Uuid;
  orderCode: string;
  amount: Vnd;
  status: PaymentStatus | ReturnStatus;
  method: PaymentMethod | null;  // null khi kind = 'refund'
  at: IsoDateTime;
}
```

## 9. Review, yêu thích, khiếu nại

```ts
interface ReviewView {           // chỉ review đã duyệt hiển thị công khai
  id: Uuid;
  author: { id: Uuid; fullName: string; avatarUrl: string | null };
  bookId: Uuid;
  bookTitle?: string;            // trang tổng hợp review toàn shop
  rating: number;                // 1–5
  title: string | null;          // tối đa 150
  content: string | null;
  imageUrls: string[];
  isVerifiedPurchase: boolean;   // nhãn "Đã mua hàng"
  createdAt: IsoDateTime;
}
interface CreateReviewRequest {
  bookId: Uuid; rating: number; title?: string; content?: string; imageUrls?: string[];
}
interface ReviewQuery {          // lọc review
  bookId?: Uuid; rating?: number; hasImage?: boolean; verifiedOnly?: boolean;
  sort?: 'created_desc' | 'created_asc'; page?: number; limit?: number;
}
/** Chủ review thấy thêm */
interface MyReviewView extends ReviewView {
  status: ContentStatus;
  rejectReason: string | null;
}
/** Admin duyệt */
interface ModerateReviewRequest { status: 'approved' | 'rejected'; rejectReason?: string } // PATCH /admin/reviews/:id/status; rejectReason bắt buộc (<= 500) khi rejected; bulk: POST /admin/reviews/bulk-action { action: 'approve'|'reject', ids, rejectReason? }

interface ToggleFavoriteResponse { isFavorited: boolean; favoriteCount: number }

interface CreateComplaintRequest {
  type: ComplaintType;
  orderId?: Uuid;                // phải là đơn của chính mình
  subject: string;               // tối đa 200
  content: string;
  imageUrls?: string[];
}
interface ComplaintView {
  id: Uuid;
  code: string;                  // "KN261025000045"
  type: ComplaintType;
  orderCode: string | null;
  subject: string;
  content: string;
  imageUrls: string[];
  status: ComplaintStatus;
  resolutionNote: string | null; // phản hồi của admin (chỉ một)
  resolvedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}
interface ResolveComplaintRequest { status: Exclude<ComplaintStatus, 'new'>; resolutionNote?: string } // new → in_progress → resolved/rejected
```

## 10. Admin: kho, báo cáo, nhật ký

```ts
/** POST /admin/books, PUT /admin/books/:id (PUT thay toàn bộ: field bỏ trống = null; authorIds/categoryIds/imageUrls bỏ trống = giữ nguyên). Ảnh upload qua POST /admin/uploads/images. */
interface AdminBookUpsertRequest {
  title: string;                                // <= 255
  slug?: string;                                // bỏ trống → BE tự sinh từ title; trùng → 409
  description?: string | null;
  price: Vnd; salePrice?: Vnd | null;           // salePrice <= price
  coverUrl?: string | null; imageUrls?: string[]; // imageUrls thay toàn bộ gallery (<= 10)
  publisherId?: Uuid | null;
  authorIds?: Uuid[]; categoryIds?: Uuid[];     // <= 10 mỗi loại; thứ tự authorIds = thứ tự hiển thị
  pageCount?: number | null; publishYear?: number | null; language?: string;
  status?: BookStatus;                          // mặc định active
  initialStock?: number;                        // CHỈ khi tạo (ghi 1 dòng stock_movements adjustment); sửa tồn dùng AdjustStockRequest
}
// DELETE /admin/books/:id = xóa mềm; POST /admin/books/bulk-action { action: 'activate'|'hide'|'discontinue'|'delete', ids (<= 100) } -> { succeeded, failed: { id, reason }[] }
/** CRUD danh mục / tác giả / NXB (A01); slug bỏ trống → tự sinh từ name; xóa bị chặn (409) khi còn sách (danh mục: còn cả danh mục con) */
interface AdminCategoryUpsertRequest { name: string; slug?: string; parentId?: Uuid | null; sortOrder?: number } // name <= 100, slug <= 120, tối đa 2 cấp
interface AdminAuthorUpsertRequest { name: string; slug?: string; bio?: string | null; avatarUrl?: string | null }  // name <= 150, slug <= 160
interface AdminPublisherUpsertRequest { name: string; slug?: string }                                            // name <= 150, slug <= 160
/** Tạo/sửa mã giảm giá (A02): code tự chuyển CHỮ HOA (3–30), endsAt > startsAt, percent <= 100, maxDiscount chỉ dùng khi percent.
 *  Coupon đã có lượt dùng thì không đổi được code/discountType/discountValue và không xóa được. usedCount do BE quản lý. */
type AdminCouponUpsertRequest = Omit<Coupon, 'id' | 'usedCount'>;
// Response coupon admin = Coupon + { state: 'active' | 'scheduled' | 'expired' | 'disabled' } (dẫn xuất); PATCH /admin/coupons/:id/status { isActive }

/** Thẻ sách ở trang quản trị — KHÔNG extends BookCard (không có inStock/lowStock/favoriteCount/authors dạng AuthorBrief) */
interface AdminBookRow {
  id: Uuid; title: string; slug: string;
  price: Vnd; salePrice: Vnd | null; coverUrl: string | null;
  status: BookStatus; stock: number; soldCount: number;
  ratingAvg: number; ratingCount: number;
  publisher: { id: Uuid; name: string; slug: string } | null;
  authors: { id: Uuid; name: string; slug: string }[];
  categories: { id: Uuid; name: string; slug: string }[];
  createdAt: IsoDateTime; updatedAt: IsoDateTime;
}
/** GET /admin/books/:id = AdminBookRow + */
interface AdminBookDetail extends AdminBookRow {
  description: string | null; pageCount: number | null; publishYear: number | null; language: string;
  favoriteCount: number; viewCount: number; imageUrls: string[];
}
/** Kho: GET /admin/inventory (lọc stockState: in | low | out). Lưu ý: "low" = 0 < stock <= low_stock_threshold, còn "out" = 0 tách riêng
 *  (khác GET /admin/dashboard/low-stock, trả cả stock = 0 của sách active). */
interface InventoryRow { bookId: Uuid; title: string; slug: string; coverUrl: string | null; status: BookStatus; stock: number; soldCount: number; updatedAt: IsoDateTime }
interface InventoryStats { totalBooks: number; lowStock: number; outOfStock: number; lowStockThreshold: number }

interface StockImportRequest {
  supplierName?: string; note?: string;
  items: { bookId: Uuid; quantity: number; unitCost: Vnd }[]; // quantity > 0
}
interface StockImportView {
  id: Uuid; supplierName: string | null; note: string | null;
  totalCost: Vnd; createdAt: IsoDateTime;
  itemCount: number; createdByName: string | null; // danh sách và chi tiết đều có
  items: { bookId: Uuid; title: string; quantity: number; unitCost: Vnd }[]; // chỉ ở chi tiết (GET /admin/inventory/imports/:id)
}
/** POST /admin/inventory/:bookId/adjustments (bookId nằm trên URL) -> { bookId, stock }. Luôn ghi stock_movements `adjustment`. */
interface AdjustStockRequest {
  type: 'increase' | 'decrease' | 'set'; // set = đặt tồn mới (báo lỗi nếu bằng tồn hiện tại)
  quantity: number;              // increase/decrease >= 1; set >= 0; decrease không được vượt tồn
  note?: string;                 // <= 500
}
interface StockMovementView {    // GET /admin/inventory/:bookId/movements (bookId nằm trên URL nên không lặp lại)
  id: string; type: StockMovementType;
  quantity: number;              // dương = tăng, âm = giảm
  stockAfter: number;
  refType: 'order' | 'import' | 'return' | 'manual' | null;
  refId: Uuid | null; note: string | null; createdByName: string | null; createdAt: IsoDateTime;
}

/** Trả hàng phía admin (A07): GET /admin/return-requests[/:id]; PATCH /admin/return-requests/:id/decision */
interface ReturnDecisionRequest { decision: 'approve' | 'reject'; adminNote?: string } // adminNote bắt buộc (<= 1000) khi reject; approve: đơn → returned, cộng kho, refundAmount = subtotal − discount
interface AdminReturnRow {
  id: Uuid; status: ReturnStatus; reason: string; refundAmount: Vnd | null; sealConfirmed: boolean;
  createdAt: IsoDateTime; reviewedAt: IsoDateTime | null;
  order: { id: Uuid; code: string; totalAmount: Vnd; subtotal: Vnd; discountAmount: Vnd };
  user: { id: Uuid; fullName: string; email: string };
}
interface AdminReturnDetail extends AdminReturnRow {
  imageUrls: string[] | null; adminNote: string | null;
  bankName: string | null; bankAccountNumber: string | null; bankAccountName: string | null;
  refundTransferredAt: IsoDateTime | null; refundTransferNote: string | null;
  items: Omit<OrderItemView, 'id'>[];
}

interface AuditLogView {         // GET /admin/audit-logs (chỉ admin)
  id: string; adminId: Uuid | null; adminName: string | null; adminEmail: string | null; action: string; // action dạng 'coupon.create', 'user.lock'…
  userAgent: string | null;
  entityType: string; entityId: Uuid | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ip: string | null; createdAt: IsoDateTime;
}

interface SystemSettings {       // GET /admin/settings/store (snake_case, đúng key system_settings)
  return_window_days: number;       // 7
  shipping_fee: Vnd;                // 30000
  low_stock_threshold: number;      // 5
  banking_qr_ttl_minutes: number;   // 10
  refused_restock_days: number;     // 7
}
/** PUT /admin/settings/store — body dùng camelCase (khác GET), field nào gửi thì cập nhật field đó; trả lại SystemSettings */
interface UpdateSystemSettingsRequest {
  returnWindowDays?: number;        // 1–60
  shippingFee?: Vnd;                // 0–1.000.000
  lowStockThreshold?: number;       // 0–1000
  bankingQrTtlMinutes?: number;     // 1–120
  refusedRestockDays?: number;      // 1–60
}

/** Báo cáo A08 (GET /admin/reports/*): query chung { from?, to?: IsoDate (giờ VN, mặc định 30 ngày gần nhất), groupBy?: 'day'|'week'|'month' }.
 *  Chia nhiều endpoint, không có một object RevenueReport duy nhất. Doanh thu chỉ tính đơn completed theo completed_at. Cache Redis 180 giây. */
interface ReportSummary {        // /summary
  totalRevenue: Vnd; completedOrders: number;
  totalOrders: number;           // đơn tạo trong khoảng (mọi trạng thái)
  averageOrderValue: Vnd; newCustomers: number;
  bankingExpiredRate: number | null; // PHẦN TRĂM 0–100 (1 số lẻ), null nếu không có đơn banking
  pendingRefundAmount: Vnd;      // yêu cầu approved chờ khách điền STK
}
type RevenuePoint = { period: IsoDate; revenue: Vnd; orderCount: number }; // /revenue -> RevenuePoint[]
// /orders-over-time -> { period: IsoDate; orderCount: number }[]; /orders-by-status -> { counts: Record<OrderStatus, number> } (đơn tạo trong khoảng)
type BestSeller = { bookId: Uuid; title: string; slug: string | null; coverUrl: string | null; quantitySold: number; revenue: Vnd }; // /best-sellers?limit=10 (<= 50)
type CouponReportRow = { code: string; description: string | null; discountType: DiscountType; usedCount: number; totalDiscount: Vnd }; // /coupons (bỏ lượt đã hoàn)
// /export?report=revenue|orders-by-status|best-sellers -> tệp CSV, không có shape JSON.
// Tồn thấp: GET /admin/dashboard/low-stock; khoản banking đã trả nhưng không nhận hàng ("khoản giữ lại" ở dbV2 A08) CHƯA có trong báo cáo.
// Dashboard: GET /admin/dashboard/{summary,sales-chart,recent-orders,low-stock,top-selling}; tìm nhanh: GET /admin/search; danh mục chọn nhanh: GET /admin/lookups.
```

## 11. Bảng tra nhanh: entity ↔ shape

| Entity (BE) | Bảng | Shape FE chính |
|---|---|---|
| `User` | users | `UserProfile` |
| `Address` | addresses | `Address` |
| `UserBankAccount` | user_bank_accounts | `BankAccount` |
| `Category` / `Author` / `Publisher` | categories / authors / publishers | `CategoryNode` / `AuthorDetail` / `PublisherBrief` |
| `Book`, `BookAuthor`, `BookCategory`, `BookImage` | books + liên kết | `BookCard`, `BookDetail` |
| `Favorite` | favorites | `isFavorited`, `favoriteCount` |
| `StockImport`, `StockImportItem`, `StockMovement` | kho | `StockImportView`, `StockMovementView` |
| `Cart`, `CartItem` | carts, cart_items | `CartView` |
| `CartMerge` | cart_merges | Chỉ BE dùng; FE thấy qua `MergeCartView.adjustments` |
| `Coupon`, `CouponUsage` | coupons, coupon_usages | `Coupon`, `ApplyCouponResponse` |
| `Order`, `OrderItem`, `OrderStatusHistory` | orders… | `OrderSummary`, `OrderDetail` |
| `Payment`, `PaymentWebhookEvent` | payments, payment_webhook_events | `PaymentView` (webhook chỉ BE dùng) |
| `ReturnRequest` | return_requests | `ReturnRequestView` |
| `Review` | reviews | `ReviewView` |
| `Complaint` | complaints | `ComplaintView` |
| `AuditLog`, `SystemSetting` | audit_logs, system_settings | `AuditLogView`, `SystemSettings` |
