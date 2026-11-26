// Response shapes of the BookStore API (/api/v1), as described in the API specification
// (sheets "API List" and "Schemas"). Only the fields the storefront reads are listed.

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type StockStatusDto = "in_stock" | "low_stock" | "out_of_stock";

export interface BookSummaryDto {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  authors: { id: string; name: string }[];
  category: { id: string; name: string } | null;
  format: string;
  price: number;
  originalPrice: number | null;
  rating: number;
  ratingCount: number;
  coverUrl: string | null;
  stockStatus: StockStatusDto;
  badges: string[];
}

export interface BookDetailDto extends BookSummaryDto {
  discountPercent: number | null;
  stockCount: number;
  synopsis: string;
  images: { type: "front" | "back" | "interior"; url: string }[];
  bibliography: {
    publisher: string;
    publicationDate: string | null;
    isbn13: string;
    pages: number;
    language: string;
    binding: string;
  };
  ratingBreakdown: Record<"1" | "2" | "3" | "4" | "5", number>;
  recommendPercent: number;
  availableFormats: { bookId: string; format: string; price: number }[];
}

export interface ReviewDto {
  id: string;
  user: { displayName: string };
  rating: number;
  title: string;
  content: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  bookCount: number;
  group?: string;
  coverUrl?: string | null;
}

export interface CategoryListDto {
  items: CategoryDto[];
  totalDisciplines: number;
  totalVolumes: number;
}

export interface CategoryDetailDto {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface AuthorSummaryDto {
  id: string;
  name: string;
  tagline?: string;
  genre?: string;
  bookCount: number;
  avatarUrl?: string | null;
  tags?: string[];
}

export interface AuthorDetailDto {
  id: string;
  name: string;
  title: string;
  lifespan: string;
  quote: string;
  bio: string;
  nationality: string;
  activeEra: string;
  primaryFocus: string;
  awards: { name: string; year: number }[];
  rating: number;
  bookCount: number;
  photoUrl: string | null;
}

export interface SearchDto {
  books: BookSummaryDto[];
  authors: { id: string; name: string; bookCount: number }[];
  collections: { slug: string; name: string; count: number }[];
}

export interface SearchCountsDto {
  all: number;
  books: number;
  authors: number;
  collections: number;
}

export interface BlogPostDto {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  topic: string;
  author: { id: string; name: string };
  coverUrl: string | null;
  readMinutes: number;
  publishedAt: string;
}

export interface BlogPostDetailDto extends BlogPostDto {
  contentHtml: string;
  tags: string[];
  relatedPosts: BlogPostDto[];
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
