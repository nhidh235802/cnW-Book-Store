export type CategoryIcon =
  | "fiction"
  | "business"
  | "technology"
  | "psychology"
  | "self-development"
  | "romance";

export interface Category {
  id: string;
  slug: string;
  name: string;
  /** Names of the sub-shelves; categories have no description of their own. */
  childNames: string[];
  bookCount: number;
}

export interface Author {
  id: string;
  name: string;
  bio: string;
  bookCount: number;
  photoUrl?: string;
}

/** Colours used to render a typographic cover when the book has no cover photograph. */
export interface CoverStyle {
  bg: string;
  fg: string;
  accent: string;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** A book as listed in grids, carts and wishlists (API: BookSummary). */
export interface Book {
  id: string;
  slug: string;
  title: string;
  authorId?: string;
  authors?: Pick<Author, "id" | "name">[];
  authorName: string;
  categoryId?: string;
  categoryName?: string;
  categorySlug?: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  /** How many readers saved the book; unknown for cart lines. */
  favoriteCount?: number;
  badge?: string;
  isNewArrival?: boolean;
  stockStatus: StockStatus;
  /** Cover photograph; falls back to the typographic `cover` when absent. */
  coverUrl?: string;
  cover: CoverStyle;
}

/** Full product page data (API: BookDetail). */
export interface BookDetail extends Book {
  description: string;
  stock: number;
  soldCount: number;
  pages: number;
  publisher: string;
  publishedYear?: number;
  language: string;
  publisherId?: string;
  /** Extra photos, in the shop's order. */
  images: string[];
}

export interface Review {
  id: string;
  userName: string;
  rating: number;
  title: string;
  content: string;
  date: string;
  verifiedPurchase: boolean;
  imageUrls: string[];
  /** Set on the shop-wide list, where each review is about a different book. */
  book?: { slug: string; title: string };
}

/** Catalogue filters, as kept in the URL. */
export interface BookFilters {
  /** Selected category slugs; books matching any selected category are included. */
  category?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  /** Selected IDs; books matching any selected author/publisher are included. */
  authorId?: string[];
  publisherId?: string[];
}

/** Options and counts for the filter panel. */
export interface BookFacets {
  categories: { id: string; slug: string; name: string; count: number }[];
  /** Absent when no book matches the other filters. */
  priceRange?: { min: number; max: number };
  authors: { id: string; name: string; count: number }[];
  publishers: { id: string; name: string; count: number }[];
}

export type BookSort = "featured" | "newest" | "price-asc" | "price-desc" | "rating";
