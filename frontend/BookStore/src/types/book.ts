import type { StaticImageData } from "next/image";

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
  icon: CategoryIcon;
}

export interface Author {
  id: string;
  name: string;
  bio: string;
  avatarUrl?: string | null;
  nationality?: string;
  born?: string;
}

/** Colours used to render a typographic cover until real artwork is available. */
export interface CoverStyle {
  bg: string;
  fg: string;
  accent: string;
}

export type BookFormat = "Hardcover" | "Paperback" | "Clothbound";

export interface Book {
  id: string;
  slug: string;
  title: string;
  authorId: string;
  authorName: string;
  categorySlug: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  badge?: string;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  description: string;
  format?: BookFormat;
  pages?: number;
  publisher?: string;
  publishedYear?: number;
  language?: string;
  isbn?: string;
  stock: number;
  cover: CoverStyle;
  /** Cover photograph (local asset or remote URL); falls back to the typographic `cover`. */
  coverImage?: StaticImageData | string;
}

export interface Review {
  id: string;
  bookId: string;
  userName: string;
  rating: number;
  title: string;
  content: string;
  date: string;
}

export type BookSort = "featured" | "newest" | "price-asc" | "price-desc" | "rating";
