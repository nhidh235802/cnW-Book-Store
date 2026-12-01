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
  description: string;
  bookCount: number;
}

export interface Author {
  id: string;
  name: string;
  /** Short line under the name, e.g. "British · 1888–1947" or the author's genre. */
  meta: string;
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
  subtitle?: string;
  authorId?: string;
  authorName: string;
  categoryId?: string;
  categoryName?: string;
  categorySlug?: string;
  format: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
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
  pages: number;
  publisher: string;
  publishedYear?: number;
  language: string;
  isbn: string;
  /** Percentage of ratings per star, keyed 1–5. */
  ratingBreakdown: Record<number, number>;
  recommendPercent: number;
}

export interface Review {
  id: string;
  userName: string;
  rating: number;
  title: string;
  content: string;
  date: string;
  verifiedPurchase: boolean;
}

/** Catalogue filters, as kept in the URL. */
export interface BookFilters {
  /** Category slug; the API filters by one category at a time. */
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
}

/** Options and counts for the filter panel. */
export interface BookFacets {
  categories: { id: string; slug: string; name: string; count: number }[];
  /** Absent when no book matches the other filters. */
  priceRange?: { min: number; max: number };
  inStockCount: number;
}

export type BookSort = "featured" | "newest" | "price-asc" | "price-desc" | "rating";
