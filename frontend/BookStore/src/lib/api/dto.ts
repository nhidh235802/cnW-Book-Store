// Response shapes of the BookStore API (/api/v1). Only the fields the storefront reads are listed.
// Catalogue and blog shapes follow the backend (backend/FE_BE_CONTRACT.md §5, §9 and src/content).

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type StockStatusDto = "in_stock" | "low_stock" | "out_of_stock";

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

export interface UserProfileDto {
  id: string;
  fullName: string;
  displayName: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  tier: string;
  memberSince: string;
}

export interface AuthResultDto {
  user: UserProfileDto;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  requires2FA?: boolean;
  twoFactorToken?: string | null;
}

export interface TokenPairDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AddressDto {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  ward: string;
  district: string;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
  handlingNote: string | null;
  isDefault: boolean;
}

export type AddressInputDto = Omit<AddressDto, "id">;

export interface ShippingAddressDto {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface PaymentMethodDto {
  id: string;
  brand: "visa" | "mastercard" | "amex";
  last4: string;
  holderName: string;
  expMonth: number;
  expYear: number;
  billingAddress: string;
  isDefault: boolean;
  label: string | null;
}

export interface CartItemDto {
  id: string;
  book: BookSummaryDto;
  format: string;
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
  options: { bookplate: boolean; giftWrap: boolean; signedSlip?: boolean };
}

export interface CartDto {
  cartId: string;
  cartToken?: string;
  items: CartItemDto[];
  savedForLater: CartItemDto[];
  promo: { code: string; discount: number } | null;
  summary: {
    itemCount: number;
    subtotal: number;
    packaging: number;
    shipping: number;
    discount: number;
    tax: number;
    total: number;
    currency: string;
    freeShippingThreshold: number;
    qualifiesFreeShipping: boolean;
  };
}

export type OrderStatusDto = "processing" | "shipped" | "delivered" | "cancelled";

export interface OrderItemDto {
  bookId: string;
  title: string;
  author: string;
  format: string;
  quantity: number;
  unitPrice: number;
  coverUrl: string | null;
}

export interface TimelineStepDto {
  step: "order_placed" | "processing" | "dispatched" | "in_transit" | "out_for_delivery" | "delivered";
  title: string;
  description: string;
  at: string | null;
  state: "done" | "active" | "pending";
}

export interface OrderSummaryDto {
  id: string;
  orderNumber: string;
  placedAt: string;
  status: OrderStatusDto;
  total: number;
  shipToName: string;
  items: OrderItemDto[];
  tracking: { carrier: string; trackingNo: string; estimatedDelivery: string } | null;
}

export interface OrderDetailDto extends OrderSummaryDto {
  shippingAddress: ShippingAddressDto;
  shippingMethod: { code: string; name: string; eta: string };
  payment: {
    method: string;
    brand?: string | null;
    last4?: string | null;
    paidAt: string | null;
    status: "paid" | "pending" | "failed" | "refunded";
  };
  summary: { subtotal: number; shipping: number; tax: number; discount: number; total: number; currency: string };
  timeline: TimelineStepDto[];
}

export interface WishlistItemDto {
  bookId: string;
  book: BookSummaryDto;
  note: string | null;
  addedAt: string;
  stockStatus: StockStatusDto;
  stockCount: number;
}

export interface ShippingMethodDto {
  code: string;
  name: string;
  eta: string;
  price: number;
  freeOver?: number;
}

export interface AvailablePaymentMethodDto {
  code: "card" | "paypal" | "cod" | "apple_pay" | "google_pay";
  name?: string;
}

export interface QuoteDto {
  subtotal: number;
  shipping: number;
  discount: number;
  tax: number;
  taxRate: number;
  total: number;
  currency: string;
}

export interface PlacedOrderDto {
  orderId: string;
  orderNumber: string;
  status: OrderStatusDto;
  paymentStatus: "paid" | "pending";
  total: number;
  estimatedDelivery: { from: string; to: string };
}

export interface OrderConfirmationDto {
  orderNumber: string;
  customerName: string;
  shippingAddress: ShippingAddressDto;
  payment: { method: string; brand?: string | null; last4?: string | null };
  estimatedDelivery: { from: string; to: string };
  summary: { subtotal: number; shipping: number; tax: number; total: number; currency: string };
  items: OrderItemDto[];
}

export interface TrackOrderDto {
  orderNumber: string;
  status: string;
  estimatedDelivery: string | null;
  carrier: string | null;
  waybill: string | null;
  timeline: TimelineStepDto[];
}
