// Response shapes of the BookStore API (/api/v1). Only the fields the storefront reads are listed.
// Catalogue and blog shapes follow the backend (backend/FE_BE_CONTRACT.md §5, §9 and src/content).

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BriefDto {
  id: string;
  name: string;
  slug: string;
}

/** Backend BookCard. Cart lines carry a subset without authors and ratings. */
export interface BookSummaryDto {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  authors?: BriefDto[];
  /** List price; the selling price is `salePrice ?? price`. */
  price: number;
  salePrice: number | null;
  ratingAvg?: number;
  ratingCount?: number;
  /** Not sent on cart lines. */
  favoriteCount?: number;
  stock: number;
}

export interface BookDetailDto extends BookSummaryDto {
  description: string | null;
  images: { id: string; url: string; sortOrder: number }[];
  categories: BriefDto[];
  publisher: BriefDto | null;
  pageCount: number | null;
  publishYear: number | null;
  language: string;
}

export interface ReviewDto {
  id: string;
  author: { id: string; fullName: string; avatarUrl: string | null };
  rating: number;
  title: string | null;
  content: string | null;
  imageUrls: string[];
  isVerifiedPurchase: boolean;
  createdAt: string;
}

/** Node of the two-level category tree. */
export interface CategoryDto extends BriefDto {
  parentId: string | null;
  sortOrder: number;
  children?: CategoryDto[];
}

export interface AuthorDto extends BriefDto {
  bio: string | null;
  avatarUrl: string | null;
}

export interface BookFacetsDto {
  categories: (BriefDto & { count: number })[];
  authors: (BriefDto & { count: number })[];
  availability: { value: "in_stock" | "out_of_stock"; count: number }[];
  priceRange: { min: number | null; max: number | null };
}

export interface BlogPostDto {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  topic: string | null;
  tags: string[];
  author?: { id: string; fullName: string };
  coverImageUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
}

/** GET /auth/me, PATCH /users/me */
export interface UserProfileDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  birthDate: string | null;
  createdAt: string;
}

export interface AddressDto {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

/** GET /users/me/bank-accounts — where refunds are paid. */
export interface BankAccountDto {
  id: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

export type CartWarningDto = "price_changed" | "out_of_stock" | "insufficient_stock" | "unavailable";

export interface CartItemDto {
  id: string;
  book: BookSummaryDto;
  quantity: number;
  /** Ticked for checkout. */
  selected: boolean;
  warning?: CartWarningDto;
}

/** GET /cart and every cart mutation. */
export interface CartDto {
  items: CartItemDto[];
  selectedSubtotal: number;
  /** Only when a guest cart has just been created. */
  cartToken?: string;
}

export type MemberOrderStatusDto =
  | "pending_payment"
  | "pending_confirmation"
  | "confirmed"
  | "shipping"
  | "delivery_refused"
  | "delivered"
  | "completed"
  | "cancelled"
  | "returned";

/** GET /users/me/orders */
export interface MemberOrderDto {
  orderId: string;
  orderNumber: string;
  status: MemberOrderStatusDto;
  method: "cod" | "banking";
  paymentStatus: "pending" | "success" | "failed" | "expired" | "refunded";
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  items: {
    bookId: string;
    title: string;
    coverUrl: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  createdAt: string;
  /** Bank transfer only. */
  transferRef: string | null;
  qrCodeUrl: string | null;
  expiresAt: string | null;
  qrExpired: boolean;
}

/** GET /users/me/orders/{orderNumber} */
export interface MemberOrderDetailDto extends MemberOrderDto {
  timeline: { status: MemberOrderStatusDto; at: string }[];
}

/** GET /users/me/favorites */
export interface FavoriteDto {
  bookId: string;
  createdAt: string;
  book: BookSummaryDto;
}

export type PaymentMethodCode = "cod" | "banking";

/** GET /payment-methods/available */
export interface AvailablePaymentMethodDto {
  code: PaymentMethodCode;
  name: string;
}

/** POST /checkout/quote */
export interface QuoteDto {
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
}

/** POST /orders, GET /orders/confirmation/{orderNumber} */
export interface PlacedOrderDto extends Omit<MemberOrderDto, "createdAt"> {
  /** Guests only: lets them reopen the confirmation for 24 hours. */
  trackingToken?: string;
}

/** POST /orders/track */
export interface TrackOrderDto {
  orderNumber: string;
  status: MemberOrderStatusDto;
  timeline: { status: MemberOrderStatusDto; at: string }[];
}
