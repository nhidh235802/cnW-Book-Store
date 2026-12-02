# Frontend types vs. DB spec (dbV2.md)

Every domain type used in `frontend/bookstore` (branch `be/admin-fix1dec`, updated 03/12/2026), compared with [dbV2.md](dbV2.md). The first version (01/12/2026) listed 14 mismatches, M1–M14; Part 3 records what happened to each. **The database did not change.**

- **Part 1** transcribes the FE types (comments removed, shapes unchanged).
- **Part 2** is the comparison: enums, tables, validation limits.
- **Part 3** is the mismatch list and its status. **Part 4** lists DB entities the FE has no type for. **Part 5** lists what was checked and matches.

Money is `bigint` in the DB and `number` in the FE (safe for VND). Timestamps are `timestamptz` in the DB and ISO `string` in the FE. Neither is repeated below.

---

## Part 1. FE type inventory

One Next.js app, `frontend/bookstore`, with two parts: the **Storefront** (`src/app/(site)`, `src/components`, `src/lib`, `src/types`) and the **Admin** SPA (`src/admin`, served under `/admin`).

UI-only types (`ButtonProps`, `Column<T>`, `ListSpec`, `ListState`, `RouteHandle`, `NavItem`, `IconName`, tab and sort unions, `SearchHit`/`SearchGroup`) are not listed because they have no DB counterpart.

### 1.1 Admin: `src/admin/features/*/types.ts`

```ts
// authors
Author      { id; name; biography: string; avatarUrl: string|null; updatedAt }
AuthorRow   extends Author { bookCount }
AuthorInput = Pick<Author, 'name'|'biography'|'avatarUrl'>

// books
PublicationStatus = 'active'|'hidden'|'discontinued'
BookDetails { publisherId: string|null; publishYear: number|null; pageCount: number|null;
              language; salePrice: number|null; description }
BookRow     { id; slug; title; authorName; categoryName; price; salePrice: number|null; stock;
              lowStockThreshold; status; coverUrl: string|null; updatedAt }
Book        { id; title; authorIds: string[]; categoryIds: string[]; price; stock; status;
              coverUrl: string|null; details: BookDetails }
BookInput = Omit<Book,'id'>
StockLevel = 'in_stock'|'low_stock'|'out_of_stock'        // derived, books/constants.ts

// categories
Category       { id; name; slug; parentId: string|null; updatedAt }
CategoryRow    extends Category { parentName: string|null; bookCount }
CategoryLookup { id; name; parentId: string|null }
CategoryInput  = Pick<Category,'name'|'parentId'> & { slug?: string }

// customers
CustomerStatus = 'active'|'unverified'|'locked'
Customer    { id; name; email; phone: string|null; registeredAt; status }
CustomerRow extends Customer { orderCount; completedCount; totalSpent; lastOrderAt: string|null }

// dashboard
LowStockBook = Pick<BookRow,'id'|'title'|'stock'|'lowStockThreshold'>

// inventory
InventoryRow   { id; title; authorName; categoryName; stock; lowStockThreshold; updatedAt }
InventoryStats { all; low; out }

// orders
FulfillmentStatus = 'pending_payment'|'pending_confirmation'|'confirmed'|'shipping'|
                    'delivery_refused'|'delivered'|'completed'|'cancelled'|'returned'
AdminTargetStatus = 'confirmed'|'shipping'|'delivered'|'delivery_refused'|'completed'
PaymentStatus     = 'pending'|'success'|'failed'|'expired'|'refunded'
PaymentMethod     = 'cod'|'banking'
Order       { id; code; customerId: string|null; customerName; customerEmail; placedAt;
              itemCount; total; status; paymentStatus; paymentMethod }
OrderItem   { bookId; title; unitPrice; quantity; lineTotal }
OrderEvent  { id; status; actor; note: string|null; at }
OrderDetail extends Order { items; recipient: {name; phone; address}; customerNote: string|null;
              subtotal; discount; shippingFee; couponCode: string|null; transactionId: string|null; history }
FulfillmentUpdate { status: AdminTargetStatus; note }

// promotions
PromotionStatus = 'active'|'scheduled'|'expired'|'disabled'   // derived by BE ("state")
DiscountType    = 'percent'|'fixed'
Promotion   { id; code; description; discountType; discountValue; maxDiscount: number|null;
              minOrderAmount; paymentMethod: PaymentMethod|null; startsAt; endsAt;
              usageLimit: number|null; perUserLimit; usedCount; isActive; status; updatedAt }
PromotionInput = Omit<Promotion,'id'|'usedCount'|'status'|'updatedAt'>

// reports
ReportInterval { label; axisLabel; orders; revenue }
BestSeller     { bookId; title; quantitySold; revenue }

// reviews
ReviewStatus = 'pending'|'approved'|'rejected'
Review { id; title; body; bookTitle; customerName; customerEmail; isVerifiedPurchase; rating;
         createdAt; status; rejectReason: string|null; imageUrls: string[];
         reviewedByName: string|null; reviewedAt: string|null }

// settings
AdminAccount   { fullName; email }
PasswordChange { currentPassword; newPassword }
StoreSettings  { shippingFee; lowStockThreshold; returnWindowDays; bankingQrTtlMinutes; refusedRestockDays }
```

List pages also use `*Counts` types (`Record<status | 'all', number>`) for tab numbers.

### 1.2 Admin: wire shapes (`features/*/api.ts`, `lib/http.ts`)

```ts
AuthorDto     { id; name; bio: string|null; avatarUrl: string|null; bookCount; updatedAt }
BookRowDto    { id; title; slug; price; salePrice: number|null; coverUrl: string|null; status; stock;
                publisher: Brief|null; authors: Brief[]; categories: Brief[]; updatedAt }   // Brief {id; name}
BookDetailDto extends BookRowDto { description: string|null; pageCount: number|null; publishYear: number|null; language }
LookupsDto    { categories; authors: Brief[]; publishers: Brief[] }
BulkResult    { succeeded; failed: {id; reason}[] }
UserDto       { id; email; fullName; phone: string|null; status; createdAt }   // customer rows add the purchase stats
InventoryRowDto   { bookId; title; stock; authors; categories; lowStockThreshold; updatedAt }
InventoryStatsDto { totalBooks; lowStock; outOfStock }
OrderRowDto   { id; code; status; paymentMethod; paymentStatus;
                customer?: { userId: string|null; fullName: string|null; email };
                recipientName; itemCount; totalAmount; createdAt }
OrderDetailDto extends OrderRowDto { items; recipientPhone; shipAddressLine; note: string|null; subtotal;
                discountAmount; shippingFee; couponCode: string|null;
                payment: { transferRef: string|null; gatewayTransactionId: string|null } | null }
OrderHistoryDto { id; toStatus; actorType: 'user'|'admin'|'system'; actorName: string|null; note: string|null; createdAt }
CouponDto     extends Omit<Promotion,'status'|'description'> { description: string|null; state }
ReviewDto     { id; rating; title: string|null; content: string|null; imageUrls: string[]|null;
                isVerifiedPurchase; status; rejectReason: string|null; book: {title}; user: {fullName; email};
                reviewedByName: string|null; reviewedAt: string|null; createdAt }
SearchDto     { books: {id; title; stock; authors: string[]}[];
                orders: {id; code; status; totalAmount; recipientName}[];
                users: {id; fullName; email; status}[] }
StoreSettingsDto { return_window_days; shipping_fee; low_stock_threshold;
                   banking_qr_ttl_minutes; refused_restock_days }    // snake_case on GET
AdminProfile  { id; email; fullName }
```

### 1.3 Storefront: `src/types/*.ts` (view models)

```ts
// book.ts
CategoryIcon = 'fiction'|'business'|'technology'|'psychology'|'self-development'|'romance'  // unused by the API
Category  { id; slug; name; childNames: string[]; bookCount }
Author    { id; name; bio; bookCount; photoUrl?: string }
CoverStyle { bg; fg; accent }
StockStatus = 'in_stock'|'low_stock'|'out_of_stock'
Book      { id; slug; title; authorId?; authorName; categoryId?; categoryName?; categorySlug?;
            price; originalPrice?; rating; reviewCount; favoriteCount?; badge?; isNewArrival?;
            stockStatus; coverUrl?; cover: CoverStyle }
BookDetail extends Book { description; stock; pages; publisher; publishedYear?; language }
Review    { id; userName; rating; title; content; date; verifiedPurchase; imageUrls: string[] }
BookFilters { category?; minPrice?; maxPrice?; minRating?; inStock? }
BookFacets  { categories: {id;slug;name;count}[]; priceRange?: {min;max}; inStockCount }
BookSort = 'featured'|'newest'|'price-asc'|'price-desc'|'rating'

// order.ts
CartWarning = 'price_changed'|'out_of_stock'|'insufficient_stock'|'unavailable'
CartItem  { id; bookId; slug; title; price; quantity; lineSubtotal; selected; warning?; cover; coverUrl? }
Cart      { items; itemCount; selectedSubtotal }
PostalAddress { fullName; phone; line1 }
Address   extends PostalAddress { id; label; isDefault }
BankAccount { id; bankName; accountNumber; accountName; isDefault }
OrderStatus = (same 9 values as FulfillmentStatus)
OrderItem { bookId; title; price; quantity; cover; coverUrl? }
OrderTimelineStep { step; title; description; at?; state: 'done'|'active'|'pending' }
Order     { orderNumber; date; status; total; shipToName; items }
OrderDetail extends Order { subtotal; shipping; discount; shippingAddress; paymentSummary; timeline; transfer? }
BankTransfer { amount; reference; qrCodeUrl: string|null; expiresAt: string|null }
TrackedOrder { orderNumber; status; timeline }
User      { id; fullName; email; phone; birthDate; memberSince; avatarUrl? }

// blog.ts
BlogPost  { id; slug; title; excerpt; topic; author; date; readMinutes; tone; imageUrl? }
BlogPostDetail extends BlogPost { contentHtml; tags: string[] }
```

### 1.4 Storefront: `src/lib/api/dto.ts` (wire shapes) and request inputs

```ts
PageMeta { page; limit; total; totalPages }
BriefDto { id; name; slug }
BookSummaryDto { id; slug; title; coverUrl: string|null; authors?; price; salePrice: number|null;
                 ratingAvg?; ratingCount?; favoriteCount?; stock }
BookDetailDto  extends BookSummaryDto { description: string|null; images: {id;url;sortOrder}[];
                 categories; publisher: BriefDto|null; pageCount: number|null; publishYear: number|null; language }
ReviewDto { id; author: {id; fullName; avatarUrl: string|null}; rating; title: string|null;
            content: string|null; imageUrls: string[]; isVerifiedPurchase; createdAt }
CategoryDto extends BriefDto { parentId: string|null; sortOrder; children?: CategoryDto[] }
AuthorDto   extends BriefDto { bio: string|null; avatarUrl: string|null }
BookFacetsDto { categories; authors; availability: {value; count}[]; priceRange: {min: number|null; max: number|null} }
BlogPostDto { id; slug; title; excerpt: string|null; content; topic: string|null; tags: string[];
              author?: {id; fullName}; coverImageUrl: string|null; publishedAt: string|null; createdAt }
UserProfileDto { id; fullName; email; phone: string|null; avatarUrl: string|null; birthDate: string|null; createdAt }
AddressDto     { id; label: string|null; recipientName; phone; addressLine; isDefault }
BankAccountDto { id; bankName; accountNumber; accountName; isDefault }
CartItemDto { id; book: BookSummaryDto; quantity; selected; warning? }
CartDto     { items; selectedSubtotal; cartToken? }
MemberOrderDto { orderId; orderNumber; status; method; paymentStatus; recipientName; recipientPhone;
                 shippingAddress; items: {bookId; title; coverUrl: string|null; quantity; unitPrice; lineTotal}[];
                 subtotal; discountAmount; shippingFee; totalAmount; createdAt;
                 transferRef: string|null; qrCodeUrl: string|null; expiresAt: string|null; qrExpired }
MemberOrderDetailDto extends MemberOrderDto { timeline: {status; at}[] }
FavoriteDto { bookId; createdAt; book: BookSummaryDto }
AvailablePaymentMethodDto { code; name }
QuoteDto { subtotal; shippingFee; discountAmount; totalAmount }
PlacedOrderDto extends Omit<MemberOrderDto,'createdAt'> { trackingToken? }
TrackOrderDto { orderNumber; status; timeline }
```

Request inputs:

```ts
RegisterInput    { fullName; email; password; confirmPassword }
ProfileInput     { fullName; phone: string|null; birthDate: string|null }
AddressInput     { label: string|null; recipientName; phone; addressLine; isDefault }
BankAccountInput = Omit<BankAccount,'id'>
PlaceOrderInput  { payment:{method}; expectedTotal; idempotencyKey; couponCode?; note?;
                   addressId?; contact?:{email;phone}; shippingAddress?:{recipientName;addressLine} }
Contact form     { name; email; phone?; subject; message }
Newsletter       { email }
```

---

## Part 2. Comparison with dbV2.md

Legend: ✅ matches · ➖ not modelled in the FE (see Part 4).

### 2.1 Enums (§4.2)

| DB enum | DB values | FE type | Result |
|---|---|---|---|
| `user_status` | unverified, active, locked | `CustomerStatus` | ✅ |
| `payment_method` | cod, banking | `PaymentMethod`, `PaymentMethodCode`, inline `method` | ✅ |
| `payment_status` | pending, success, failed, expired, refunded | `PaymentStatus`, inline `paymentStatus` | ✅ |
| `order_status` | 9 values | `FulfillmentStatus`, `OrderStatus`, `MemberOrderStatusDto` | ✅ all 9 present, spelled the same |
| `book_status` | active, hidden, discontinued | `PublicationStatus` | ✅ |
| `content_status` | pending, approved, rejected | `ReviewStatus` | ✅ |
| `discount_type` | percent, fixed | `DiscountType` | ✅ |
| `actor_type` | user, admin, system | `OrderHistoryDto.actorType` | ✅ |
| `user_role` | user, admin | none | ➖ the FE never reads `role` |
| `stock_movement_type` | import, sale, cancel_release, return, refused_return, adjustment | none (stock adjust sends the API verb `type:'set'`) | ✅ the BE records it as `adjustment` |
| `blog_post_status`, `contact_message_status`, `newsletter_status`, `return_status`, `complaint_type`, `complaint_status` | | none | ➖ |

Derived unions with no DB enum: `PromotionStatus` (`state` derived from `isActive`/`startsAt`/`endsAt`), `StockLevel`, `StockStatus`, `CartWarning`. `AdminTargetStatus` is the subset of `order_status` an admin may set (§2.5 / §3.1).

### 2.2 Tables

| DB table | FE type(s) | Field-level result |
|---|---|---|
| **users** | Admin `Customer`, `UserDto`, `AdminProfile`; Storefront `UserProfileDto`, `User` | ✅ `full_name`, `phone` (nullable), `status`, `created_at`, `birth_date`. ➖ `role`, `last_login_at`, `locked_until`; `avatar_url` in Admin |
| **addresses** | `AddressDto`, `Address`, `AddressInput` | ✅ the view model renames to `fullName`/`line1` (presentation only) |
| **user_bank_accounts** | `BankAccountDto`, `BankAccount`, `BankAccountInput` | ✅ |
| **categories** | Admin `Category*`; Storefront `CategoryDto`, `Category` | ✅ `childNames` is derived from the child categories |
| **authors** | Admin `Author*`, `AuthorDto`; Storefront `AuthorDto`, `Author` | ✅ Admin renames `bio→biography` and maps both ways |
| **publishers** | `Brief`, `BriefDto` | ✅ only id/name/slug are used |
| **books** | Admin `Book*`; Storefront `Book*` | ✅ including `favorite_count` (storefront cards and detail), `rating_avg`, `rating_count`. ➖ `view_count`, `sold_count`, `deleted_at` |
| **book_images** | `BookDetailDto.images` | ✅ |
| **favorites** | `FavoriteDto` | ✅ |
| **carts / cart_items** | `CartDto`, `CartItemDto`, `CartItem` | ✅ `observed_price` stays internal and surfaces as `warning: price_changed` |
| **coupons** | Admin `Promotion`, `CouponDto` | ✅ all columns except `created_by`; `description` null ↔ `''` |
| **orders** | Admin `Order*`; Storefront `MemberOrderDto`, `PlacedOrderDto`, `Order*` | ✅ the storefront identifies orders by `code` (`orderNumber`) only. ➖ status timestamps (the history covers them), `idempotency_key`, `coupon_id` |
| **order_items** | Admin `OrderItem`; Storefront `MemberOrderDto.items` | ✅ |
| **order_status_history** | `OrderHistoryDto`, `OrderEvent`; Storefront `timeline` | ✅ `from_status`, `actor_id` not modelled |
| **payments** | embedded in the order shapes | ✅ ➖ `paid_at`, `webhook_received_at` |
| **reviews** | Admin `Review`; Storefront `Review` | ✅ including `image_urls`, `reviewed_by`/`reviewed_at` (admin) |
| **blog_posts** | Storefront `BlogPost*` | ✅ ➖ `is_featured`, `view_count`, `status` |
| **system_settings** | Admin `StoreSettings` | ✅ exactly the 5 seeded keys |
| **contact_messages** | contact form payload | ✅ |
| **newsletter_subscribers** | `{email}` | ✅ |

### 2.3 Length and format limits enforced by FE forms vs DB columns

| Field (DB column) | DB limit | FE limit |
|---|---|---|
| `books.title` | varchar(255) | 255 ✅ |
| `books.price`, `sale_price` | ≥ 0, `sale_price ≤ price` | same; capped at 1,000,000,000 ✅ |
| `books.publish_year` | smallint | 1000–3000 ✅ |
| `books.language` | varchar(20), default `vi` | select, default `vi` ✅ |
| `authors.name` | varchar(150) | 150 ✅ |
| `categories.name` / `slug` | varchar(100) / (120) | 100 / 120 ✅ |
| `users.full_name` | varchar(100) | 100 ✅ |
| `users.birth_date` | date | not in the future ✅ |
| `addresses.label` / `recipient_name` / `address_line` | 30 / 100 / 500 | 30 / 100 / 500 ✅ |
| `addresses.phone`, `orders.recipient_phone` | varchar(15) | 8–15 digits ✅ |
| `user_bank_accounts.bank_name` / `account_name` | varchar(100) | 100 ✅ |
| `user_bank_accounts.account_number` | varchar(30) | 30, letters and digits ✅ |
| `coupons.code` | varchar(30), uppercase | `[A-Z0-9_-]{3,30}` ✅ |
| `coupons` numbers | `discount_value` > 0 (≤ 100 if percent), limits > 0 | same; capped at 1,000,000,000 ✅ |
| `coupons.description` | text | 500 ✅ stricter |
| `coupons.ends_at` | > `starts_at` | end date ≥ start date ✅ |
| `contact_messages.name` / `phone` / `subject` | 100 / 15 / 200 | 100 / 15 / 200 ✅ |
| `orders.note` | text | 500 ✅ stricter |
| password | ≥ 8, letters and digits (G06); API maximum 72 | register, change, reset and admin forms: 8–72 with letters and digits ✅ |
| OTP | 6 digits | `[0-9]{6}` ✅ |
| `idempotency_key` | varchar(64) | 36 ✅ |

---

## Part 3. Mismatches and what happened to them

| ID | Mismatch found on 01/12 | Status |
|---|---|---|
| **M1** | Storefront `BookDetail.isbn`: no such column | **Fixed.** Field and "ISBN" row removed; search boxes no longer mention ISBN |
| **M2** | Bank account number `maxLength` 40, column is 30 | **Fixed.** 30 |
| **M3** | `Category.description`: no such column (it held child names) | **Fixed.** Renamed `childNames`; the page looks the same |
| **M4** | `Author.meta`, `Book.format`, `Book.subtitle`, `ratingBreakdown`, `recommendPercent`: mock leftovers | **Fixed.** Removed, with the "Format" row |
| **M5** | No `favoriteCount` / `isFavorited` (G01, G02) | **Fixed** for the count: shown on book cards and the book page. It comes from the cached catalogue, so it can lag by a few minutes, including right after the reader taps the heart. `isFavorited` is **not read on purpose**: catalogue pages are cached for every visitor, so the heart state comes from `/users/me/favorites` |
| **M6** | Review photos never shown (G04, A05) | **Fixed** in the admin dialog and on the storefront book page (`http(s)` URLs only). The G04 filter "has photos" still has no UI |
| **M7** | `ratingAvg` is `numeric` in the DB | **No change needed.** The BE entity converts it to a number |
| **M8** | `Order.id` held the order number | **Fixed.** `id` removed; `orderNumber` is the only identifier |
| **M9** | No birth date on the profile (M12 spec) | **Fixed.** Shown and editable in account settings |
| **M10** | Guest orders showed the recipient as "Customer" | **Fixed.** The admin shows "Guest" |
| **M11** | Admin `OrderDetailDto.payment` nullable although every order has one | **Left as is.** Over-permissive only; the code handles it |
| **M12** | Is `blog_posts.content` nullable? | **Resolved.** The migration declares it `not null`; dbV2 §4.6 now says so. `author` stays optional because a deleted account is not joined |
| **M13** | Category name/slug without `maxLength` | **Fixed.** 100 / 120 |
| **M14** | Change/reset password only checked 8 characters | **Fixed.** One shared rule with register (`lib/utils/password.ts`) |

### Differences that are intentional (listed so nobody trips on them)

| ID | Where | Difference |
|---|---|---|
| I1 | Admin new-book form | Status defaults to `'hidden'` (DB default `'active'`): the safer choice |
| I2 | Admin `AuthorInput`, `BookInput`, `CategoryInput` | `slug` is not sent, or only when typed; the BE generates it |
| I3 | Admin `Author.biography` vs `bio` | Renamed and mapped both ways |
| I5 | Admin `BookInput.stock` | Only used on create (`initialStock`); later changes go through inventory adjustments so every change writes `stock_movements` |
| I6 | Storefront `User.phone`, `User.birthDate` | DB columns are nullable; the mapper uses `""` |
| I7 | Storefront `Book.stockStatus` | `low_stock` is never produced: the public API does not expose the threshold |
| I8 | Admin `Order.customerEmail` | `''` on `/admin/users/:id/orders`, where the email is already known |

(I4, "only the first author and category are editable", is fixed: the book form edits up to 10 of each.)

---

## Part 4. DB entities with no FE type

Not mismatches: spec features the FE has not built yet. The `D` numbers refer to [admin-api-progress.md](admin-api-progress.md).

| DB table / feature | Spec | Admin FE | Storefront FE |
|---|---|---|---|
| `return_requests` | M08, M19, A07 | no returns queue (D01) | no return or refund form |
| `complaints` | M16, A06 | no screen (D02) | none |
| `stock_imports`, `stock_movements` | A01 | no import form or history (D03) | n/a |
| `publishers` management | A01 | read-only lookup (D05) | n/a |
| Customer lock/unlock and edit | A09 | read-only (D04) | n/a |
| `audit_logs` | A04 | none | n/a |
| `blog_posts` (CMS), `static_pages` | §8.2 | none | blog read-only; no static-page types |
| `saved_articles` | §8.2 | n/a | none |
| `contact_messages` replies | §8.2 | none | send only |
| `newsletter_subscribers` unsubscribe | §8.2 | n/a | subscribe only |
| Review submission, `GET /users/me/reviews` | M09 | n/a | no write or "my reviews" UI |
| `coupon_usages`, `payment_webhook_events`, `cart_merges` | | n/a | BE-internal |
| Transaction history (`payments` + `return_requests`) | M19 | n/a | none |

---

## Part 5. Verified matches (no action)

- The shared enums line up value for value: `order_status` (9), `payment_status` (5), `payment_method` (2), `book_status` (3), `user_status` (3), `content_status`, `discount_type`, `actor_type`.
- `StoreSettings` covers exactly the 5 keys seeded by `20261018100007_seed_system_settings`.
- `Address`/`BankAccount` fields match their tables, including nullable `label` and `is_default`.
- Order money fields (`subtotal`, `discountAmount`, `shippingFee`, `totalAmount`) match `orders`; `QuoteDto` uses the same four.
- The admin status-transition map matches §3.1 and §2.5.
- Guest checkout fields match G09 and `ck_orders_guest`; `trackingToken` and `POST /orders/track` match.
- Member order money and QR fields match `payments`.
