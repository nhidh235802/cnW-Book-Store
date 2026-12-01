# Frontend types vs. DB spec (dbV2.md)

Snapshot of every domain type used in `frontend/` (branch `be/admin-fix1dec`, 01/12/2026), followed by a field-by-field comparison with [dbV2.md](dbV2.md).

- **Part 1** transcribes the FE types (comments trimmed, shapes unchanged).
- **Part 2** is the comparison: enums, tables, validation limits.
- **Part 3** is the mismatch list, ranked. **Part 4** lists DB entities the FE has no type for. **Part 5** lists what was checked and matches.

Money is `bigint` in the DB and `number` in the FE (safe for VND). Timestamps are `timestamptz` in the DB and ISO `string` in the FE. Neither is repeated below.

---

## Part 1. FE type inventory

Two apps: **Admin** (`frontend/AdminSiteBookStore`, Vite) and **Storefront** (`frontend/BookStore`, Next.js).

### Files read

| App | Files |
|---|---|
| Admin | `features/{authors,books,categories,customers,dashboard,orders,promotions,reports,reviews,settings}/types.ts`; `features/books/book-form-model.ts`; `features/promotions/promotion-form-model.ts`; every `features/*/api.ts` (inline DTOs); every `features/*/constants.ts`; `lib/http.ts`; `lib/status.ts`; form components (for length and format validation) |
| Storefront | `src/types/{book,order,blog}.ts`; `src/lib/api/dto.ts`; `lib/api/{mappers,account,auth,cart,catalog,checkout,me}.ts`; `lib/utils/order-status.ts`; `lib/auth/session.ts`; form components (for length and format validation) |

UI-only types (`ButtonProps`, `Column<T>`, `ListView`, `RouteHandle`, `NavItem`, `IconName`, `SortOption`, tab unions) are not listed because they have no DB counterpart.

### 1.1 Admin: `features/*/types.ts`

```ts
// authors
Author      { id; name; biography: string; avatarUrl: string|null; updatedAt }
AuthorRow   extends Author { bookCount: number }
AuthorInput = Pick<Author, 'name'|'biography'|'avatarUrl'>

// books
PublicationStatus = 'active'|'hidden'|'discontinued'
BookDetails { publisherId: string|null; publishYear: number|null; pageCount: number|null;
              language: string; salePrice: number|null; description: string }
BookRow     { id; slug; title; authorName; categoryName; price; salePrice: number|null; stock;
              lowStockThreshold; status: PublicationStatus; coverUrl: string|null; updatedAt }
Book        { id; title; authorIds: string[]; categoryIds: string[]; price; stock;
              status; coverUrl: string|null; details: BookDetails }
BookInput = Omit<Book,'id'>
StockLevel = 'in_stock'|'low_stock'|'out_of_stock'        // derived, constants.ts

// categories
Category    { id; name; slug; parentId: string|null; updatedAt }
CategoryRow extends Category { parentName: string|null; bookCount: number }
CategoryInput = Pick<Category,'name'|'slug'|'parentId'>

// customers
CustomerStatus = 'active'|'unverified'|'locked'
Customer    { id; name; email; phone: string|null; registeredAt; status }
CustomerRow extends Customer { orderCount; completedCount; totalSpent; lastOrderAt: string|null }
CustomerDetail extends CustomerRow { orders: Order[] }

// dashboard
LowStockBook = Pick<BookRow,'id'|'title'|'stock'|'lowStockThreshold'>

// orders
FulfillmentStatus = 'pending_payment'|'pending_confirmation'|'confirmed'|'shipping'|
                    'delivery_refused'|'delivered'|'completed'|'cancelled'|'returned'
AdminTargetStatus = 'confirmed'|'shipping'|'delivered'|'delivery_refused'|'completed'
PaymentStatus     = 'pending'|'success'|'failed'|'expired'|'refunded'
PaymentMethod     = 'cod'|'banking'
Order       { id; code; customerId: string|null; customerName; customerEmail; placedAt;
              itemCount; total; status: FulfillmentStatus; paymentStatus; paymentMethod }
OrderItem   { bookId; title; unitPrice; quantity; lineTotal }
OrderEvent  { id; status: FulfillmentStatus; actor: string; note: string|null; at }
OrderDetail extends Order { items: OrderItem[]; recipient: {name; phone; address};
              customerNote: string|null; subtotal; discount; shippingFee;
              couponCode: string|null; transactionId: string|null; history: OrderEvent[] }
FulfillmentUpdate { status: AdminTargetStatus; note: string }

// promotions
PromotionStatus = 'active'|'scheduled'|'expired'|'disabled'   // derived by BE ("state")
DiscountType    = 'percent'|'fixed'
Promotion   { id; code; description: string; discountType; discountValue; maxDiscount: number|null;
              minOrderAmount; paymentMethod: PaymentMethod|null; startsAt; endsAt;
              usageLimit: number|null; perUserLimit; usedCount; isActive; status; updatedAt }
PromotionInput = Omit<Promotion,'id'|'usedCount'|'status'|'updatedAt'>

// reports
ReportInterval { label; axisLabel; orders; revenue }
BestSeller     { bookId; title; quantitySold; revenue }

// reviews
ReviewStatus = 'pending'|'approved'|'rejected'
Review { id; title: string; body: string; bookTitle; customerName; customerEmail;
         isVerifiedPurchase; rating; createdAt; status; rejectReason: string|null }

// settings
AdminAccount   { fullName; email }
PasswordChange { currentPassword; newPassword }
StoreSettings  { shippingFee; lowStockThreshold; returnWindowDays; bankingQrTtlMinutes; refusedRestockDays }
```

### 1.2 Admin: inline API DTOs (`features/*/api.ts`, `lib/http.ts`)

```ts
// authors/api.ts
AuthorDto { id; name; bio: string|null; avatarUrl: string|null; bookCount; updatedAt }
  PUT/POST body: { name; bio: string|null; avatarUrl }                  // no slug sent

// books/api.ts
Brief { id; name }
BookRowDto    { id; title; slug; price; salePrice: number|null; coverUrl: string|null;
                status: PublicationStatus; stock; publisher: Brief|null;
                authors: Brief[]; categories: Brief[]; updatedAt }
BookDetailDto extends BookRowDto { description: string|null; pageCount: number|null;
                publishYear: number|null; language: string }
LookupsDto    { categories: Brief[]; authors: Brief[]; publishers: Brief[] }
  POST body: { title; price; status; coverUrl; authorIds; categoryIds; publisherId; publishYear;
               pageCount; language; salePrice; description: string|null; initialStock }   // no slug sent
  adjustStock body: { type: 'set'; quantity; note }

// categories/api.ts: sends CategoryInput as-is (name, slug, parentId); reads CategoryRow as-is

// customers/api.ts
UserDto { id; email; fullName; phone: string|null; status: CustomerStatus; createdAt }

// dashboard/api.ts
Kpi { value; changePct: number|null }
SummaryDto { revenue: Kpi; orders: Kpi; newCustomers: Kpi; booksSold: Kpi }
LowStockDto { bookId; title; stock; threshold }

// orders/api.ts
OrderRowDto { id; code; status; paymentMethod; paymentStatus;
              customer?: { userId: string|null; fullName: string|null; email };
              recipientName; itemCount; totalAmount; createdAt }
OrderDetailDto extends OrderRowDto { items: OrderItem[]; recipientPhone; shipAddressLine;
              note: string|null; subtotal; discountAmount; shippingFee; couponCode: string|null;
              payment: { transferRef: string|null; gatewayTransactionId: string|null } | null }
OrderHistoryDto { id: string; toStatus; actorType: 'user'|'admin'|'system'; actorName: string|null;
              note: string|null; createdAt }

// promotions/api.ts
CouponDto extends Omit<Promotion,'status'|'description'> { description: string|null; state: PromotionStatus }

// reports/api.ts
RevenuePoint { period; revenue }   OrdersPoint { period; orderCount }
SummaryDto { totalRevenue; totalOrders; averageOrderValue }

// reviews/api.ts
ReviewDto { id; rating; title: string|null; content: string|null; isVerifiedPurchase; status;
            rejectReason: string|null; book: {title}; user: {fullName; email}; createdAt }

// settings/api.ts
StoreSettingsDto { return_window_days; shipping_fee; low_stock_threshold;
                   banking_qr_ttl_minutes; refused_restock_days }    // snake_case on GET
AdminProfile     { id; email; fullName }                             // lib/http.ts
```

Form-model types (`BookFormValues`, `BookDetailsFormValues`, `PromotionFormValues`) are string mirrors of `Book`, `BookDetails` and `PromotionInput`. They add no new fields. `PromotionFormValues.enabled: 'yes'|'no'` maps to `isActive`.

### 1.3 Storefront: `src/types/*.ts` (view models)

```ts
// book.ts
CategoryIcon = 'fiction'|'business'|'technology'|'psychology'|'self-development'|'romance'  // unused by the API
Category  { id; slug; name; description: string; bookCount }
Author    { id; name; meta: string; bio: string; bookCount; photoUrl?: string }
CoverStyle { bg; fg; accent }
StockStatus = 'in_stock'|'low_stock'|'out_of_stock'
Book      { id; slug; title; subtitle?; authorId?; authorName; categoryId?; categoryName?; categorySlug?;
            format: string; price; originalPrice?; rating; reviewCount; badge?; isNewArrival?;
            stockStatus; coverUrl?; cover: CoverStyle }
BookDetail extends Book { description; stock; pages; publisher: string; publishedYear?; language;
            isbn: string; ratingBreakdown: Record<number,number>; recommendPercent }
Review    { id; userName; rating; title; content; date; verifiedPurchase }
BookFilters { category?; minPrice?; maxPrice?; minRating?; inStock? }
BookFacets  { categories: {id;slug;name;count}[]; priceRange?: {min;max}; inStockCount }
BookSort = 'featured'|'newest'|'price-asc'|'price-desc'|'rating'

// order.ts
CartWarning = 'price_changed'|'out_of_stock'|'insufficient_stock'|'unavailable'
CartItem  { id; bookId; slug; title; price; quantity; lineSubtotal; selected; warning?; cover; coverUrl? }
Cart      { items; itemCount; selectedSubtotal }
PostalAddress { fullName; phone; line1 }
Address   extends PostalAddress { id; label: string; isDefault }
BankAccount { id; bankName; accountNumber; accountName; isDefault }
OrderStatus = (same 9 values as FulfillmentStatus)
OrderItem { bookId; title; price; quantity; cover; coverUrl? }
OrderTimelineStep { step; title; description; at?; state: 'done'|'active'|'pending' }
Order     { id; orderNumber; date; status; total; shipToName; items }
OrderDetail extends Order { subtotal; shipping; discount; shippingAddress: PostalAddress;
            paymentSummary: string; timeline; transfer?: BankTransfer }
BankTransfer { amount; reference; qrCodeUrl: string|null; expiresAt: string|null }
TrackedOrder { orderNumber; status; timeline }
User      { id; fullName; email; phone: string; memberSince; avatarUrl? }

// blog.ts
BlogPost  { id; slug; title; excerpt; topic; author: string; date; readMinutes; tone; imageUrl? }
BlogPostDetail extends BlogPost { contentHtml; tags: string[] }
```

### 1.4 Storefront: `src/lib/api/dto.ts` (wire shapes) and request inputs

```ts
PageMeta { page; limit; total; totalPages }
BriefDto { id; name; slug }
BookSummaryDto { id; slug; title; coverUrl: string|null; authors?: BriefDto[]; price; salePrice: number|null;
                 ratingAvg?; ratingCount?; stock }
BookDetailDto  extends BookSummaryDto { description: string|null; images: {id;url;sortOrder}[];
                 categories: BriefDto[]; publisher: BriefDto|null; pageCount: number|null;
                 publishYear: number|null; language }
ReviewDto { id; author: {id; fullName; avatarUrl: string|null}; rating; title: string|null;
            content: string|null; isVerifiedPurchase; createdAt }
CategoryDto extends BriefDto { parentId: string|null; sortOrder; children?: CategoryDto[] }
AuthorDto   extends BriefDto { bio: string|null; avatarUrl: string|null }
BookFacetsDto { categories; authors; availability: {value: 'in_stock'|'out_of_stock'; count}[];
                priceRange: {min: number|null; max: number|null} }
BlogPostDto { id; slug; title; excerpt: string|null; content: string; topic: string|null; tags: string[];
              author?: {id; fullName}; coverImageUrl: string|null; publishedAt: string|null; createdAt }
UserProfileDto { id; fullName; email; phone: string|null; avatarUrl: string|null; createdAt }
AddressDto     { id; label: string|null; recipientName; phone; addressLine; isDefault }
BankAccountDto { id; bankName; accountNumber; accountName; isDefault }
CartItemDto { id; book: BookSummaryDto; quantity; selected; warning? }
CartDto     { items; selectedSubtotal; cartToken? }
MemberOrderDto { orderId; orderNumber; status; method: 'cod'|'banking';
                 paymentStatus: 'pending'|'success'|'failed'|'expired'|'refunded';
                 recipientName; recipientPhone; shippingAddress;
                 items: {bookId; title; coverUrl: string|null; quantity; unitPrice; lineTotal}[];
                 subtotal; discountAmount; shippingFee; totalAmount; createdAt;
                 transferRef: string|null; qrCodeUrl: string|null; expiresAt: string|null; qrExpired }
MemberOrderDetailDto extends MemberOrderDto { timeline: {status; at}[] }
FavoriteDto { bookId; createdAt; book: BookSummaryDto }
AvailablePaymentMethodDto { code: 'cod'|'banking'; name }
QuoteDto { subtotal; shippingFee; discountAmount; totalAmount }
PlacedOrderDto extends Omit<MemberOrderDto,'createdAt'> { trackingToken? }
TrackOrderDto { orderNumber; status; timeline }
```

Request inputs:

```ts
RegisterInput    { fullName; email; password; confirmPassword }
AddressInput     { label: string|null; recipientName; phone; addressLine; isDefault }
BankAccountInput = Omit<BankAccount,'id'>
PlaceOrderInput  { payment:{method}; expectedTotal; idempotencyKey; couponCode?; note?;
                   addressId?; contact?:{email;phone}; shippingAddress?:{recipientName;addressLine} }
Contact form     { name; email; phone?; subject; message }
Newsletter       { email }
```

---

## Part 2. Comparison with dbV2.md

Legend: ✅ matches · ⚠️ differs (see Part 3 for the ID) · ➖ not modelled in the FE (see Part 4).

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
| `stock_movement_type` | import, sale, cancel_release, return, refused_return, adjustment | none (`adjustStock` sends API-level `type:'set'`) | ✅ `set` is an API verb (`increase`/`decrease`/`set`, API.md §5.x) that the BE records as `type=adjustment` |
| `blog_post_status`, `contact_message_status`, `newsletter_status`, `return_status`, `complaint_type`, `complaint_status` | | none | ➖ |

Derived unions with no DB enum, documented as derived in the FE: `PromotionStatus` (API.md: `state` derived from `isActive`/`startsAt`/`endsAt`), `StockLevel`, `StockStatus`, `CartWarning`. `AdminTargetStatus` is a subset of `order_status` and matches the §2.5 / §3.1 admin transitions (`pending_confirmation→confirmed`, `confirmed→shipping`, `shipping→delivered|delivery_refused`, `delivered→completed`).

### 2.2 Tables

| DB table (§4.x) | FE type(s) | Field-level result |
|---|---|---|
| **users** (4.3) | Admin `Customer`, `UserDto`, `AdminProfile`; Storefront `UserProfileDto`, `User` | ✅ `full_name→fullName`, `phone` nullable, `status`, `created_at`. ⚠️ M9 (no `birth_date`). ➖ `avatar_url` in Admin, `role`, `last_login_at`, `locked_until` |
| **addresses** (4.3) | `AddressDto`, `Address`, `AddressInput` | ✅ `label` nullable, `recipient_name→recipientName`, `phone`, `address_line→addressLine`, `is_default`. The view model renames to `fullName`/`line1`, which is only presentational |
| **user_bank_accounts** (4.3) | `BankAccountDto`, `BankAccount`, `BankAccountInput` | ✅ names and types. ⚠️ M2 (length 40 vs 30) |
| **categories** (4.4) | Admin `Category*`; Storefront `CategoryDto`, `Category` | ✅ Admin `name`, `slug`, `parentId`. ✅ Storefront `parentId`, `sortOrder`, `children`. ⚠️ M3 (`Category.description`) |
| **authors** (4.4) | Admin `Author*`, `AuthorDto`; Storefront `AuthorDto`, `Author` | ✅ `bio`, `avatar_url`. Admin renames `bio→biography` and the mapper converts both ways. ⚠️ M4 (`Author.meta`) |
| **publishers** (4.4) | `Brief {id,name}`, `BriefDto` | ✅ only id/name/slug are used |
| **books** (4.4) | Admin `BookRow`, `Book`, `BookDetails`, `BookRowDto`; Storefront `BookSummaryDto`, `BookDetailDto`, `Book`, `BookDetail` | ✅ `title`, `slug`, `price`, `sale_price` (null), `cover_url` (null), `page_count`, `publish_year`, `language`, `status`, `stock`, `rating_avg`, `rating_count`, `description`. ⚠️ M1 (`isbn`), M4 (`format`, `subtitle`), M5 (no `favorite_count`/`is_favorited`), M7 (`rating_avg` type). ➖ `view_count`, `sold_count`, `deleted_at` |
| **book_images** | `BookDetailDto.images {id,url,sortOrder}` | ✅ |
| **favorites** | `FavoriteDto {bookId,createdAt,book}` | ✅ |
| **carts / cart_items** (4.5) | `CartDto`, `CartItemDto`, `CartItem` | ✅ `quantity`, `selected`. `observed_price` stays internal and surfaces as `warning: price_changed` |
| **coupons** (4.5) | Admin `Promotion`, `CouponDto`, `PromotionInput` | ✅ all 14 columns present with the same nullability. `description` is nullable in the DB and the DTO and is mapped to `''`. The FE adds the derived `status` and `updatedAt`. `created_by` is not modelled |
| **orders** (4.5) | Admin `Order*`, `OrderRowDto`, `OrderDetailDto`; Storefront `MemberOrderDto`, `PlacedOrderDto`, `Order*` | ✅ `code`, `user_id` (null = guest), `status`, `payment_method`, `recipient_name`, `recipient_phone`, `ship_address_line`, `note`, `subtotal`, `discount_amount`, `shipping_fee`, `total_amount`, `coupon_code`. ⚠️ M8 (`Order.id` = code), M10 (guest name), M11 (`payment` nullable). ➖ `guest_email` as its own field, `paid_at`/`confirmed_at`/`shipped_at`/`refused_at`/`delivered_at`/`completed_at`/`cancelled_at`/`returned_at` (the FE uses history instead), `idempotency_key`, `coupon_id` |
| **order_items** (4.5) | Admin `OrderItem`; Storefront `MemberOrderDto.items` | ✅ `book_id`, `quantity`, `unit_price`, `line_total`, `title_snapshot→title`, `cover_snapshot→coverUrl` (null, Storefront only) |
| **order_status_history** (4.5) | `OrderHistoryDto`, `OrderEvent`; Storefront `timeline {status,at}` | ✅ `to_status`, `actor_type`, `note`. `id` is a DB bigint and the FE types it as `string`. The BE DTO declares `id: string` as well, so this is consistent. `from_status` and `actor_id` are not modelled |
| **payments** (4.5) | embedded: `paymentStatus`, `paymentMethod`, `transferRef`, `qrCodeUrl`, `expiresAt`, `payment{...}` | ✅ `transfer_ref`, `qr_code_url`, `expires_at`, `gateway_transaction_id`, `status`, `method`. ➖ `paid_at`, `webhook_received_at`. ⚠️ M11 |
| **reviews** (4.6) | Admin `Review`, `ReviewDto`; Storefront `ReviewDto`, `Review` | ✅ `rating`, `title` (null), `content` (null), `is_verified_purchase`, `status`, `reject_reason`. ⚠️ M6 (no `image_urls`) |
| **blog_posts** (4.6) | Storefront `BlogPostDto`, `BlogPost*` | ✅ `title`, `slug`, `excerpt` (null), `topic` (null), `tags`, `cover_image_url`, `published_at` (null). ⚠️ M12 (nullability). ➖ `is_featured`, `view_count`, `status` |
| **system_settings** (4.7) | Admin `StoreSettings`, `StoreSettingsDto` | ✅ exactly the 5 seeded keys, and the snake_case DTO keys equal the DB keys |
| **contact_messages** | contact form payload | ✅ `name`, `email`, `phone?`, `subject`, `message`. Length limits match (see 2.3) |
| **newsletter_subscribers** | `{email}` | ✅ |
| all other tables | | ➖ see Part 4 |

### 2.3 Length and format limits enforced by FE forms vs DB columns

| Field (DB column) | DB limit | FE limit | Result |
|---|---|---|---|
| `books.title` | varchar(255) | `maxLength=255` | ✅ |
| `authors.name` | varchar(150) | `maxLength=150` | ✅ |
| `categories.name` / `slug` | varchar(100) / (120) | no `maxLength` on either input (slug via `slugify()`) | ⚠️ M13 |
| `users.full_name` | varchar(100) | 100 (admin settings, storefront settings, register) | ✅ |
| `addresses.label` | varchar(30) | 30 | ✅ |
| `addresses.recipient_name` | varchar(100) | 100 | ✅ |
| `addresses.address_line` | varchar(500) | 500 | ✅ |
| `addresses.phone` / `orders.recipient_phone` | varchar(15) | regex 8–15 digits | ✅ |
| `user_bank_accounts.bank_name` / `account_name` | varchar(100) | 100 / 100 | ✅ |
| `user_bank_accounts.account_number` | **varchar(30)** | **`maxLength=40`** | ⚠️ M2 |
| `coupons.code` | varchar(30), uppercase | regex `[A-Z0-9_-]{3,30}`, `.toUpperCase()`; storefront input `maxLength=30` | ✅ |
| `coupons.discount_value` | > 0; ≤ 100 if percent | ≥ 1; ≤ 100 if percent | ✅ |
| `coupons.max_discount` | ≥ 0 | ≥ 1 (blank = no cap) | ✅ stricter, harmless |
| `coupons.per_user_limit` / `usage_limit` | > 0; `used_count ≤ usage_limit` | ≥ 1; `usageLimit ≥ usedCount` | ✅ |
| `coupons.ends_at` | > `starts_at` | start 00:00:00, end 23:59:59 (+07:00), end date ≥ start date | ✅ |
| `books.sale_price` | ≥ 0 and ≤ `price` | same checks | ✅ |
| `books.price`, `stock` | ≥ 0 | integer ≥ 0 | ✅ |
| `books.publish_year` | smallint | 1000–3000 | ✅ |
| `books.language` | varchar(20), default `vi` | select vi/en/fr/de/ja plus the stored value; default `vi` | ✅ |
| `contact_messages.name` / `phone` / `subject` | 100 / 15 / 200 | 100 / 15 / 200 | ✅ |
| `orders.note` | text | `maxLength=500` | ✅ stricter |
| password | ≥ 8, letters and digits (G06) | storefront register ✅; admin ✅ (`^(?=.*[A-Za-z])(?=.*\d).{8,72}$`); storefront change/reset password forms only use `minLength=8` | ⚠️ M14 |
| OTP | 6 digits | `pattern=[0-9]{6}` | ✅ |
| `idempotency_key` | varchar(64) | `newUuid()` (36 chars) | ✅ |

---

## Part 3. Mismatches

Ranked by impact. "BE" means the NestJS DTOs in `backend/src`, checked only where the doc and FE were ambiguous.

### Real mismatches (the FE disagrees with the spec)

| ID | Where | FE says | dbV2 says | Impact |
|---|---|---|---|---|
| **M1** | Storefront `BookDetail.isbn` (`types/book.ts`), set to `""` in `mappers.ts:108` | `isbn: string` | §6: `isbn` was removed ("Bỏ … `isbn`"). No such column. | Dead field. The UI hides or dashes it. Remove it. |
| **M2** | Storefront `components/features/account/bank-accounts.tsx:57` | `account_number` input `maxLength={40}` | `user_bank_accounts.account_number varchar(30)` | A 31–40 character account number passes the FE and is rejected by the BE (422 or DB error). Change it to 30. |
| **M3** | Storefront `Category.description` (`types/book.ts`) | required `string`, filled with the children's names joined by " · " (`mappers.ts:131`) | `categories` has no `description` column | The field is invented client-side. Rename it (for example `childNames`) or drop it. |
| **M4** | Storefront `Author.meta`, `Book.format`, `Book.subtitle`, `BookDetail.ratingBreakdown`, `BookDetail.recommendPercent` | present; the mapper sets `""`, `""`, `undefined`, `{}`, `0` | no matching columns on `authors` or `books`; rating breakdown and recommend % are not derivable from `rating_avg`/`rating_count` | Placeholders left from the mock data. The UI shows empty or zero values. Remove them, or ask the BE for the data. |
| **M5** | Storefront `BookSummaryDto` / `Book` | no `favoriteCount` or `isFavorited` | G01 (card shows favorite count), G02 (`is_favorited` flag), M11, §3.2 "Yêu thích" | The storefront cannot show like counts or the heart state from book payloads. Wishlist state comes only from `/users/me/favorites`. Spec feature gap. |
| **M6** | Storefront `ReviewDto` / `Review`; Admin `ReviewDto` / `Review` | no `imageUrls` | `reviews.image_urls text[]`; G04 outputs review images and filters by "có ảnh"; A05 previews the review | Review photos are never displayed, on the storefront or in the admin approval queue. |
| **M7** | Storefront `BookSummaryDto.ratingAvg?: number` | `number`, wrapped in `Number(...)` by the mapper | `rating_avg numeric(3,2)` | Fine at runtime because BE declares `number` and the mapper coerces. Type-level only: the DB type is `numeric`, which `pg` returns as a string unless the BE transforms it. |
| **M8** | Storefront `Order.id` (`mappers.ts:237`) | `id = dto.orderNumber` | `orders.id` is a uuid; `orders.code` is the number | Intentional ("the API looks orders up by number") but misleading: `Order.id` is not the PK. `MemberOrderDto.orderId` carries the real uuid and is unused. |
| **M9** | Storefront `UserProfileDto`, `User`, `updateProfile` | no `birthDate` | `users.birth_date date`; M12 lists "ngày sinh" as a profile input | The profile form cannot read or edit birth date. |
| **M10** | Admin `OrderDetailDto.customer`, `toOrder` | for guest orders `customerName = recipientName` | `orders` stores only `recipient_name` and `guest_email`; there is no guest account name | Not wrong, but a guest's name is the recipient's name, which may differ. The label "Customer" is imprecise for guests. |
| **M11** | Admin `OrderDetailDto.payment: {…} \| null` | nullable | `payments.order_id` is UQ NN: exactly one payment per order | Over-permissive, so no break. The `?? null` fallback never fires for valid data. |
| **M12** | Storefront `BlogPostDto.content: string`, `author?: {…}` | `content` non-null, `author` optional | `blog_posts.content` has no NN in §4.6 (ambiguous); `author_id` is NN, so `author` should always be present | If `content` can be NULL, `toBlogPost` crashes on `dto.content.replace(...)`. Confirm NN in the migration, or guard it. |
| **M13** | Admin `category-editor.tsx` | no `maxLength` on name or slug | `categories.name varchar(100)`, `slug varchar(120)` | Over-length input is only caught by the BE. Add `maxLength` 100 and 120. |
| **M14** | Storefront `settings-forms.tsx:87,93`, `password-reset-forms.tsx:55,59` | change and reset password check only `minLength=8` | G06/M13/M14: ≥ 8 characters **with letters and digits** | Weak passwords reach the BE, which rejects them (the register form and the admin form do validate). Inconsistent UX only. |

### Differences that look intentional (listed so nobody trips on them)

| ID | Where | Difference |
|---|---|---|
| I1 | Admin `toBookFormValues` | New-book status defaults to `'hidden'`. DB default is `'active'`. The FE is the safer choice, so keep it, but note the divergence. |
| I2 | Admin `Author`/`AuthorInput`/`BookInput` | No `slug` is sent. `books.slug` and `authors.slug` are NN UQ, but BE DTOs (`admin-books.dto.ts`, `admin-taxonomy.dto.ts`) mark `slug?` optional, so the BE generates it. Categories do send a slug (auto-slugified, editable). |
| I3 | Admin `Author.biography` vs DB/DTO `bio` | Renamed in `authors/api.ts`; mapped both ways. |
| I4 | Admin `Book` edit form | Only the first author and category are editable; the rest are preserved (`replaceFirst`). DB allows many (`book_authors`, `book_categories`). |
| I5 | Admin `BookInput.stock` | Only used on create (`initialStock`). Later changes go through `/admin/inventory/{id}/adjustments`, which keeps the "every stock change writes `stock_movements`" rule (§A01). |
| I6 | Storefront `User.phone: string` | DB `phone` is nullable. The mapper converts `null → ""`. |
| I7 | Storefront `Book.stockStatus` | Only `in_stock`/`out_of_stock` are produced. `low_stock` exists in the type but needs `low_stock_threshold`, which the public API does not expose. |
| I8 | Admin `Order.customerEmail` | `''` when the BE omits `customer` (only on `/admin/users/:id/orders`, where the email is already known). |

---

## Part 4. DB entities with no FE type

Not mismatches. These are spec features the FE has not built (or does not need) yet. The "Spec" column says where the doc expects them.

| DB table / feature | Spec | Admin FE | Storefront FE |
|---|---|---|---|
| `return_requests` + `return_status` | M08, M19, A07 | no returns queue (so `delivered→returned` is never triggered from the admin) | no return request or refund-form UI |
| `complaints` + `complaint_*` | M16, A06 | none | none |
| `stock_imports`, `stock_import_items`, `stock_movements` | A01 (phiếu nhập kho, lịch sử biến động) | only the "Adjust stock" dialog; no import form or movement history. The adjustment reason list includes "Restock from supplier", which is recorded as an adjustment rather than an `import`. | n/a |
| `publishers` management | A01 | only a read-only lookup | n/a |
| `books.deleted_at`, `users.deleted_at` (soft delete) | A01 | no delete actions for books, categories or authors | n/a |
| `users.role` change, lock/unlock | A09 | read-only customers list (BE has `PATCH /admin/users/{id}/status`) | n/a |
| `audit_logs` | A04 | none | n/a |
| `blog_posts` (admin CMS), `static_pages` | §8.2 | none | blog read-only; no static-page types |
| `saved_articles` | §8.2 | n/a | none |
| `contact_messages` replies (`admin_reply`, `access_token_hash`) | §8.2 | none | send-only; no "view reply" |
| `newsletter_subscribers` unsubscribe | §8.2 | n/a | subscribe only; no unsubscribe flow |
| `reviews` submission (`POST /books/{bookId}/reviews`) and `GET /users/me/reviews` | M09 | n/a | no write or "my reviews" types |
| `coupon_usages`, `payment_webhook_events`, `cart_merges` | | n/a | BE-internal, correctly absent |
| Order timestamps (`paid_at`, `delivered_at`, …), `payments.paid_at`/`webhook_received_at` | §4.5 | not exposed; the history timeline covers it | same |
| Transaction history (merge of `payments` + `return_requests`) | M19 | n/a | none |

---

## Part 5. Verified matches (no action)

- All five shared enums line up value for value: `order_status` (9), `payment_status` (5), `payment_method` (2), `book_status` (3), `user_status` (3), plus `content_status`, `discount_type`, `actor_type`.
- `StoreSettings` and `StoreSettingsDto` cover exactly the 5 keys seeded by `20261018100007_seed_system_settings`, with matching DB key names.
- `Promotion` (admin) covers all 14 `coupons` columns with the right nullability, and the form validation encodes the DB CHECKs (`percent ≤ 100`, `usage_limit ≥ used_count`, `ends_at > starts_at`, uppercase code ≤ 30).
- `Book`/`BookRow` money, stock and nullability match `books`: `sale_price` ≤ `price` is enforced in the form and `stock ≥ 0` is checked.
- `Address`/`BankAccount` fields match `addresses` and `user_bank_accounts`, including `label` nullable and `is_default`.
- The order money fields (`subtotal`, `discountAmount`, `shippingFee`, `totalAmount`) match `orders`, and `QuoteDto` uses the same four.
- The admin status-transition map (`NEXT_STATUSES`) matches §3.1 and §2.5 exactly.
- Guest checkout fields (`contact.email`, `contact.phone`, `shippingAddress.{recipientName,addressLine}`) match G09 and `ck_orders_guest`. `trackingToken` and `POST /orders/track {orderNumber,email}` match.
- `GET /users/me/orders` money and QR fields (`transferRef`, `qrCodeUrl`, `expiresAt`) match `payments`.

## Suggested fixes (smallest first)

1. **M2**: `bank-accounts.tsx` `maxLength` 40 → 30.
2. **M13**: add `maxLength` 100 and 120 to the category name and slug inputs.
3. **M14**: reuse `passwordProblem()` in the storefront change and reset password forms.
4. **M1, M3, M4**: delete the placeholder fields (`isbn`, `Category.description`, `Author.meta`, `Book.format`, `Book.subtitle`, `ratingBreakdown`, `recommendPercent`), or rename them to say they are derived.
5. **M12**: confirm `blog_posts.content` is NN in the migration (`20261126000001_blog_content`) and either mark it NN in dbV2 or guard `toBlogPost`.
6. **M5, M6, M9**: the three feature gaps (favorite count and flag, review images, birth date). These need BE fields as well as FE work.
