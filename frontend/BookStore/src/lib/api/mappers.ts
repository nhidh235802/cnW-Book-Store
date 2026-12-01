// Converts API payloads (dto.ts) into the view models the components render (src/types).
import type { BlogPost, BlogPostDetail } from "@/types/blog";
import type { Author, Book, BookDetail, Category, CoverStyle, Review } from "@/types/book";
import type {
  Address,
  Cart,
  CartItem,
  Order,
  OrderDetail,
  OrderItem,
  OrderTimelineStep,
  PaymentMethod,
  PostalAddress,
  TrackedOrder,
  User,
} from "@/types/order";
import type {
  AddressDto,
  AuthorDto,
  BlogPostDto,
  BookDetailDto,
  BookSummaryDto,
  CartDto,
  CartItemDto,
  CategoryDto,
  OrderDetailDto,
  OrderItemDto,
  OrderSummaryDto,
  PaymentMethodDto,
  ReviewDto,
  ShippingAddressDto,
  TimelineStepDto,
  TrackOrderDto,
  UserProfileDto,
} from "./dto";

// ---- Generated artwork -----------------------------------------------------

const COVER_PALETTES: CoverStyle[] = [
  { bg: "#f2ece0", fg: "#3a2a1a", accent: "#c0703a" },
  { bg: "#ebe4d4", fg: "#2b2620", accent: "#8a6b3a" },
  { bg: "#1d1d1b", fg: "#f4f0e6", accent: "#d9b35c" },
  { bg: "#d8c3a0", fg: "#3b2a17", accent: "#6e4b25" },
  { bg: "#e9d9b8", fg: "#8a2a1f", accent: "#8a2a1f" },
  { bg: "#7a5a32", fg: "#f1e2bf", accent: "#e2c27a" },
  { bg: "#f4f1ea", fg: "#1f3b5a", accent: "#b2442f" },
  { bg: "#5b6b4c", fg: "#f2ead6", accent: "#e3cf9a" },
  { bg: "#3e2f24", fg: "#ecdcbc", accent: "#c9a467" },
  { bg: "#2f4a3a", fg: "#f0e3c2", accent: "#e0b45a" },
];

const BLOG_TONES = [
  "linear-gradient(135deg, #6b4a2b 0%, #b0834f 55%, #e6c995 100%)",
  "linear-gradient(135deg, #2b2621 0%, #5a4a3a 50%, #a38b6b 100%)",
  "linear-gradient(135deg, #3a2414 0%, #7a4b26 50%, #c08a4f 100%)",
];

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Stable typographic cover colours for a book without a cover photograph. */
export function coverFor(id: string): CoverStyle {
  return COVER_PALETTES[hash(id) % COVER_PALETTES.length];
}

// ---- Catalogue -------------------------------------------------------------

const LANGUAGES: Record<string, string> = { vi: "Tiếng Việt", en: "English" };

export function toBook(dto: BookSummaryDto): Book {
  const authors = dto.authors ?? [];
  const onSale = dto.salePrice != null && dto.salePrice < dto.price;
  const price = dto.salePrice ?? dto.price;
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    authorId: authors[0]?.id,
    authorName: authors.map((author) => author.name).join(", ") || "Unknown author",
    format: "",
    price,
    originalPrice: onSale ? dto.price : undefined,
    rating: Number(dto.ratingAvg ?? 0),
    reviewCount: dto.ratingCount ?? 0,
    badge: onSale ? `-${Math.round((1 - price / dto.price) * 100)}%` : undefined,
    stockStatus: dto.stock > 0 ? "in_stock" : "out_of_stock",
    coverUrl: dto.coverUrl ?? undefined,
    cover: coverFor(dto.id),
  };
}

export function toBookDetail(dto: BookDetailDto): BookDetail {
  const category = dto.categories[0];
  return {
    ...toBook(dto),
    categoryId: category?.id,
    categoryName: category?.name,
    categorySlug: category?.slug,
    coverUrl: dto.coverUrl ?? dto.images[0]?.url,
    description: dto.description ?? "",
    stock: dto.stock,
    pages: dto.pageCount ?? 0,
    publisher: dto.publisher?.name ?? "",
    publishedYear: dto.publishYear ?? undefined,
    language: LANGUAGES[dto.language] ?? dto.language,
    // Not exposed by the backend; the UI hides or dashes them.
    isbn: "",
    ratingBreakdown: {},
    recommendPercent: 0,
  };
}

export function toReview(dto: ReviewDto): Review {
  return {
    id: dto.id,
    userName: dto.author.fullName,
    rating: dto.rating,
    title: dto.title ?? "",
    content: dto.content ?? "",
    date: dto.createdAt,
    verifiedPurchase: dto.isVerifiedPurchase,
  };
}

export function toCategory(dto: CategoryDto, bookCount = 0): Category {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    description: (dto.children ?? []).map((child) => child.name).join(" · "),
    bookCount,
  };
}

export function toAuthor(dto: AuthorDto, bookCount = 0): Author {
  return {
    id: dto.id,
    name: dto.name,
    meta: "",
    bio: dto.bio ?? "",
    bookCount,
    photoUrl: dto.avatarUrl ?? undefined,
  };
}

const WORDS_PER_MINUTE = 200;

export function toBlogPost(dto: BlogPostDto): BlogPost {
  const words = dto.content.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    excerpt: dto.excerpt ?? "",
    topic: dto.topic ?? "",
    author: dto.author?.fullName ?? "",
    date: dto.publishedAt ?? dto.createdAt,
    readMinutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)),
    tone: BLOG_TONES[hash(dto.id) % BLOG_TONES.length],
    imageUrl: dto.coverImageUrl ?? undefined,
  };
}

export function toBlogPostDetail(dto: BlogPostDto): BlogPostDetail {
  return { ...toBlogPost(dto), contentHtml: dto.content, tags: dto.tags ?? [] };
}

// ---- Cart ------------------------------------------------------------------

function toCartItem(dto: CartItemDto): CartItem {
  const book = toBook(dto.book);
  return {
    id: dto.id,
    bookId: book.id,
    slug: book.slug,
    title: book.title,
    authorName: book.authorName,
    format: dto.format,
    price: dto.unitPrice,
    quantity: dto.quantity,
    lineSubtotal: dto.lineSubtotal,
    cover: book.cover,
    coverUrl: book.coverUrl,
  };
}

export function toCart(dto: CartDto): Cart {
  return {
    items: dto.items.map(toCartItem),
    savedForLater: (dto.savedForLater ?? []).map(toCartItem),
    promo: dto.promo ?? undefined,
    summary: {
      itemCount: dto.summary.itemCount,
      subtotal: dto.summary.subtotal,
      shipping: dto.summary.shipping,
      discount: dto.summary.discount,
      tax: dto.summary.tax,
      total: dto.summary.total,
      freeShippingThreshold: dto.summary.freeShippingThreshold,
      qualifiesFreeShipping: dto.summary.qualifiesFreeShipping,
    },
  };
}

// ---- Account ---------------------------------------------------------------

export function toUser(dto: UserProfileDto): User {
  return {
    id: dto.id,
    fullName: dto.fullName,
    displayName: dto.displayName || dto.fullName,
    email: dto.email,
    phone: dto.phone ?? "",
    memberSince: dto.memberSince,
    avatarUrl: dto.avatarUrl ?? undefined,
  };
}

function toPostalAddress(dto: ShippingAddressDto | AddressDto): PostalAddress {
  return {
    fullName: dto.fullName,
    phone: dto.phone,
    line1: dto.line1,
    line2: dto.line2 ?? undefined,
    district: "district" in dto ? dto.district : undefined,
    city: dto.city,
    state: dto.state ?? undefined,
    postalCode: dto.postalCode,
    country: dto.country,
  };
}

export function toAddress(dto: AddressDto): Address {
  return {
    ...toPostalAddress(dto),
    id: dto.id,
    label: dto.label,
    ward: dto.ward,
    handlingNote: dto.handlingNote ?? undefined,
    isDefault: dto.isDefault,
  };
}

export function toPaymentMethod(dto: PaymentMethodDto): PaymentMethod {
  return {
    id: dto.id,
    brand: dto.brand,
    last4: dto.last4,
    holder: dto.holderName,
    expiry: `${String(dto.expMonth).padStart(2, "0")}/${String(dto.expYear).slice(-2)}`,
    isDefault: dto.isDefault,
    label: dto.label ?? undefined,
  };
}

// ---- Orders ----------------------------------------------------------------

function toOrderItem(dto: OrderItemDto): OrderItem {
  return {
    bookId: dto.bookId,
    title: dto.title,
    authorName: dto.author,
    format: dto.format,
    price: dto.unitPrice,
    quantity: dto.quantity,
    cover: coverFor(dto.bookId),
    coverUrl: dto.coverUrl ?? undefined,
  };
}

export function toOrder(dto: OrderSummaryDto): Order {
  return {
    id: dto.id,
    orderNumber: dto.orderNumber,
    date: dto.placedAt,
    status: dto.status,
    total: dto.total,
    shipToName: dto.shipToName,
    items: dto.items.map(toOrderItem),
  };
}

function toTimeline(steps: TimelineStepDto[] | undefined): OrderTimelineStep[] {
  return (steps ?? []).map((step) => ({ ...step, at: step.at ?? undefined }));
}

const PAYMENT_LABELS: Record<string, string> = {
  card: "Card",
  paypal: "PayPal",
  cod: "Cash on delivery",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
};

export function paymentLabel(payment: { method: string; brand?: string | null; last4?: string | null }) {
  if (payment.last4) {
    const brand = payment.brand ? payment.brand[0].toUpperCase() + payment.brand.slice(1) : "Card";
    return `${brand} ending ${payment.last4}`;
  }
  return PAYMENT_LABELS[payment.method] ?? payment.method;
}

export function toOrderDetail(dto: OrderDetailDto): OrderDetail {
  return {
    ...toOrder(dto),
    subtotal: dto.summary.subtotal,
    shipping: dto.summary.shipping,
    tax: dto.summary.tax,
    discount: dto.summary.discount,
    total: dto.summary.total,
    shippingAddress: toPostalAddress(dto.shippingAddress),
    shippingMethod: dto.shippingMethod ? `${dto.shippingMethod.name} · ${dto.shippingMethod.eta}` : "",
    paymentSummary: `${paymentLabel(dto.payment)} · ${dto.payment.status}`,
    timeline: toTimeline(dto.timeline),
  };
}

export function toTrackedOrder(dto: TrackOrderDto): TrackedOrder {
  return {
    orderNumber: dto.orderNumber,
    status: dto.status,
    estimatedDelivery: dto.estimatedDelivery ?? undefined,
    carrier: dto.carrier ?? undefined,
    waybill: dto.waybill ?? undefined,
    timeline: toTimeline(dto.timeline),
  };
}
