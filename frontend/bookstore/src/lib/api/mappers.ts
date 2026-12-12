// Converts API payloads (dto.ts) into the view models the components render (src/types).
import type { BlogPost, BlogPostDetail } from "@/types/blog";
import type { Author, Book, BookDetail, Category, CoverStyle, Review } from "@/types/book";
import type {
  Address,
  BankTransfer,
  Cart,
  CartItem,
  Order,
  OrderDetail,
  OrderTimelineStep,
  OrderStatus,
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
  MemberOrderDetailDto,
  MemberOrderDto,
  PlacedOrderDto,
  ReviewDto,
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

const LANGUAGES: Record<string, string> = { vi: "Tiếng Việt", en: "Tiếng Anh" };

export function toBook(dto: BookSummaryDto): Book {
  // Cart lines and wishlist entries come without authors.
  const authors = dto.authors ?? [];
  const onSale = dto.salePrice != null && dto.salePrice < dto.price;
  const price = dto.salePrice ?? dto.price;
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    authorId: authors[0]?.id,
    authors: authors.map(({ id, name }) => ({ id, name })),
    authorName: authors.map((author) => author.name).join(", ") || (dto.authors ? "Không rõ tác giả" : ""),
    price,
    originalPrice: onSale ? dto.price : undefined,
    rating: Number(dto.ratingAvg ?? 0),
    reviewCount: dto.ratingCount ?? 0,
    favoriteCount: dto.favoriteCount,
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
    // Admin-supplied URLs; only web addresses are shown.
    images: [...dto.images]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((image) => image.url)
      .filter((url) => /^https?:\/\//i.test(url)),
    publisherId: dto.publisher?.id,
    description: dto.description ?? "",
    stock: dto.stock,
    soldCount: dto.soldCount,
    pages: dto.pageCount ?? 0,
    publisher: dto.publisher?.name ?? "",
    publishedYear: dto.publishYear ?? undefined,
    language: LANGUAGES[dto.language] ?? dto.language,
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
    // Writers supply these URLs, so only web addresses may become links.
    imageUrls: (dto.imageUrls ?? []).filter((url) => /^https?:\/\//i.test(url)),
    book: dto.book && { slug: dto.book.slug, title: dto.book.title },
  };
}

export function toCategory(dto: CategoryDto, bookCount = 0): Category {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    childNames: (dto.children ?? []).map((child) => child.name),
    bookCount,
  };
}

export function toAuthor(dto: AuthorDto, bookCount = 0): Author {
  return {
    id: dto.id,
    name: dto.name,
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
  const { id: bookId, slug, title, price, originalPrice, cover, coverUrl } = toBook(dto.book);
  return {
    id: dto.id,
    bookId,
    slug,
    title,
    price,
    originalPrice,
    quantity: dto.quantity,
    lineSubtotal: price * dto.quantity,
    selected: dto.selected,
    warning: dto.warning,
    cover,
    coverUrl,
  };
}

export function toCart(dto: CartDto): Cart {
  return {
    items: dto.items.map(toCartItem),
    itemCount: dto.items.reduce((sum, item) => sum + item.quantity, 0),
    selectedSubtotal: dto.selectedSubtotal,
  };
}

// ---- Account ---------------------------------------------------------------

export function toUser(dto: UserProfileDto): User {
  return {
    id: dto.id,
    fullName: dto.fullName,
    email: dto.email,
    phone: dto.phone ?? "",
    birthDate: dto.birthDate ?? "",
    memberSince: dto.createdAt,
    avatarUrl: dto.avatarUrl ?? undefined,
  };
}

export function toAddress(dto: AddressDto): Address {
  return {
    id: dto.id,
    label: dto.label ?? "Địa chỉ",
    fullName: dto.recipientName,
    phone: dto.phone,
    line1: dto.addressLine,
    isDefault: dto.isDefault,
  };
}

// ---- Orders ----------------------------------------------------------------

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Chờ thanh toán",
  pending_confirmation: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  delivery_refused: "Giao hàng không thành công",
  delivered: "Đã giao hàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
};

export function toOrder(dto: MemberOrderDto): Order {
  return {
    orderId: dto.orderId,
    orderNumber: dto.orderNumber,
    date: dto.createdAt,
    status: dto.status,
    total: dto.totalAmount,
    shipToName: dto.recipientName,
    items: dto.items.map((item) => ({
      bookId: item.bookId,
      title: item.title,
      price: item.unitPrice,
      quantity: item.quantity,
      cover: coverFor(item.bookId),
      coverUrl: item.coverUrl ?? undefined,
    })),
    needsRefundForm: dto.needsRefundForm,
  };
}

function toTimeline(events: { status: OrderStatus; at: string }[]): OrderTimelineStep[] {
  return events.map((event) => ({
    step: event.status,
    title: ORDER_STATUS_LABELS[event.status],
    description: "",
    at: event.at,
    state: "done",
  }));
}

const PAYMENT_LABELS: Record<MemberOrderDto["method"], string> = {
  cod: "Thanh toán khi nhận hàng",
  banking: "Chuyển khoản",
};

const PAYMENT_STATUS_LABELS: Record<MemberOrderDto["paymentStatus"], string> = {
  pending: "chờ thanh toán",
  success: "đã thanh toán",
  failed: "thất bại",
  expired: "đã hết hạn",
  refunded: "đã hoàn tiền",
};

export function paymentSummary(payment: Pick<MemberOrderDto, "method" | "paymentStatus">) {
  return `${PAYMENT_LABELS[payment.method]} · ${PAYMENT_STATUS_LABELS[payment.paymentStatus]}`;
}

/** Transfer details while the bank payment is still awaited. */
export function pendingTransfer(order: PlacedOrderDto | MemberOrderDto): BankTransfer | undefined {
  if (order.status !== "pending_payment" || !order.transferRef) return undefined;
  return {
    orderNumber: order.orderNumber,
    status: order.paymentStatus === "failed" ? "failed" : "pending",
    simulator: order.paymentSimulator,
    amount: order.totalAmount,
    reference: order.transferRef,
    qrCodeUrl: order.qrExpired ? null : order.qrCodeUrl,
    expiresAt: order.expiresAt,
  };
}

export function toOrderDetail(dto: MemberOrderDetailDto): OrderDetail {
  return {
    ...toOrder(dto),
    canComplete: dto.canComplete,
    canRequestReturn: dto.canRequestReturn,
    returnDeadline: dto.returnDeadline,
    returnRequestId: dto.returnRequest?.id,
    subtotal: dto.subtotal,
    shipping: dto.shippingFee,
    discount: dto.discountAmount,
    shippingAddress: { fullName: dto.recipientName, phone: dto.recipientPhone, line1: dto.shippingAddress },
    paymentSummary: paymentSummary(dto),
    timeline: toTimeline(dto.timeline),
    transfer: pendingTransfer(dto),
  };
}

export function toTrackedOrder(dto: TrackOrderDto): TrackedOrder {
  return { orderNumber: dto.orderNumber, status: dto.status, timeline: toTimeline(dto.timeline) };
}
