// Catalogue queries backed by the cnW backend (see backend/FE_BE_CONTRACT.md §5).
// Backend DTOs are mapped onto the UI types in @/types/book so pages stay unchanged.
// Blog posts have no backend endpoint yet, so they still come from mock data.
import { cacheLife } from "next/cache";
import { blogPosts } from "@/lib/data/catalog";
import type { Author, Book, BookSort, Category, CategoryIcon, CoverStyle, Review } from "@/types/book";
import { apiFetch, apiGet, apiGetOptional, toQuery, type PagedResponse } from "./client";

export const PAGE_SIZE = 8;

export interface BookQuery {
  category?: string;
  q?: string;
  sort?: BookSort;
  page?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

// ---------- Backend shapes (FE_BE_CONTRACT.md §5, §9) ----------

interface Brief {
  id: string;
  name: string;
  slug: string;
}

interface ApiAuthor extends Brief {
  bio: string | null;
  avatarUrl: string | null;
}

interface ApiCategory extends Brief {
  parentId: string | null;
  sortOrder: number;
  children?: ApiCategory[];
}

interface ApiBookCard {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  authors: Brief[];
  price: number;
  salePrice: number | null;
  ratingAvg: number;
  ratingCount: number;
  favoriteCount: number;
  stock: number;
  inStock: boolean;
}

interface ApiBookDetail extends ApiBookCard {
  description: string | null;
  images: { id: string; url: string; sortOrder: number }[];
  categories: Brief[];
  publisher: Brief | null;
  pageCount: number | null;
  publishYear: number | null;
  language: string;
  soldCount: number;
}

interface ApiReview {
  id: string;
  author: { id: string; fullName: string; avatarUrl: string | null };
  bookId: string;
  rating: number;
  title: string | null;
  content: string | null;
  createdAt: string;
}

interface ApiFacets {
  categories: (Brief & { count: number })[];
  authors: (Brief & { count: number })[];
}

// ---------- Mapping helpers ----------

const COVER_PALETTE: CoverStyle[] = [
  { bg: "#2f3e46", fg: "#f4efe6", accent: "#c9a66b" },
  { bg: "#7a2e2e", fg: "#f7efe3", accent: "#e3b778" },
  { bg: "#1f3a5f", fg: "#eef2f7", accent: "#d8b26e" },
  { bg: "#3d5a40", fg: "#f2efe4", accent: "#e0c27a" },
  { bg: "#e8dcc4", fg: "#2b2622", accent: "#9c3d2e" },
  { bg: "#4a3b5c", fg: "#f3eef7", accent: "#d9a85b" },
];

const CATEGORY_ICONS: CategoryIcon[] = [
  "fiction",
  "business",
  "technology",
  "psychology",
  "self-development",
  "romance",
];

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const LANGUAGES: Record<string, string> = { vi: "Tiếng Việt", en: "English" };

function toBook(card: ApiBookCard, detail?: ApiBookDetail): Book {
  const onSale = card.salePrice !== null && card.salePrice < card.price;
  return {
    id: card.id,
    slug: card.slug,
    title: card.title,
    authorId: card.authors[0]?.id ?? "",
    authorName: card.authors.map((a) => a.name).join(", ") || "Unknown author",
    categorySlug: detail?.categories[0]?.slug ?? "",
    price: card.salePrice ?? card.price,
    originalPrice: onSale ? card.price : undefined,
    rating: Number(card.ratingAvg) || 0,
    reviewCount: card.ratingCount,
    badge: onSale ? `-${Math.round((1 - card.salePrice! / card.price) * 100)}%` : undefined,
    description: detail?.description ?? "",
    pages: detail?.pageCount ?? undefined,
    publisher: detail?.publisher?.name,
    publishedYear: detail?.publishYear ?? undefined,
    language: detail ? (LANGUAGES[detail.language] ?? detail.language) : undefined,
    stock: card.stock,
    cover: COVER_PALETTE[hash(card.id) % COVER_PALETTE.length],
    coverImage: card.coverUrl ?? detail?.images[0]?.url ?? undefined,
  };
}

function toCategory(category: ApiCategory): Category {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.children?.length
      ? category.children.map((child) => child.name).join(" · ")
      : "",
    icon: CATEGORY_ICONS[hash(category.slug) % CATEGORY_ICONS.length],
  };
}

function toAuthor(author: ApiAuthor): Author {
  return { id: author.id, name: author.name, bio: author.bio ?? "", avatarUrl: author.avatarUrl };
}

function toReview(review: ApiReview): Review {
  return {
    id: review.id,
    bookId: review.bookId,
    userName: review.author.fullName,
    rating: review.rating,
    title: review.title ?? "",
    content: review.content ?? "",
    date: review.createdAt,
  };
}

function toPaginated(res: PagedResponse<ApiBookCard>): Paginated<Book> {
  return {
    items: res.data.map((card) => toBook(card)),
    total: res.meta.total,
    page: res.meta.page,
    totalPages: Math.max(1, res.meta.totalPages),
  };
}

const SORTS: Record<BookSort, string> = {
  featured: "sold_desc",
  newest: "created_desc",
  "price-asc": "price_asc",
  "price-desc": "price_desc",
  rating: "rating_desc",
};

export function isBookSort(value: string | undefined): value is BookSort {
  return value !== undefined && value in SORTS;
}

// ---------- Books ----------

export async function getBooks({
  category,
  q,
  sort = "featured",
  page = 1,
}: BookQuery = {}): Promise<Paginated<Book>> {
  "use cache";
  cacheLife("minutes");
  const query = toQuery({ q, sort: SORTS[sort], page: Math.max(1, page), limit: PAGE_SIZE });
  try {
    const path = category ? `/categories/${encodeURIComponent(category)}/books` : "/books";
    return toPaginated(await apiFetch<PagedResponse<ApiBookCard>>(`${path}${query}`));
  } catch (error) {
    if (category) return { items: [], total: 0, page: 1, totalPages: 1 };
    throw error;
  }
}

/** Up to 100 books (backend max page size), used for static params and the wishlist. */
export async function getAllBooks() {
  "use cache";
  cacheLife("minutes");
  const res = await apiFetch<PagedResponse<ApiBookCard>>(`/books${toQuery({ limit: 100 })}`);
  return res.data.map((card) => toBook(card));
}

export async function getBookBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  const detail = await apiGetOptional<ApiBookDetail>(`/books/${encodeURIComponent(slug)}`);
  return detail ? toBook(detail, detail) : undefined;
}

export async function getBestSellers(limit = 5) {
  "use cache";
  cacheLife("minutes");
  const res = await apiFetch<PagedResponse<ApiBookCard>>(`/books/best-sellers${toQuery({ limit })}`);
  return res.data.map((card) => toBook(card));
}

export async function getNewArrivals(limit = 4) {
  "use cache";
  cacheLife("minutes");
  const res = await apiFetch<PagedResponse<ApiBookCard>>(`/books/new-arrivals${toQuery({ limit })}`);
  return res.data.map((card) => ({ ...toBook(card), isNewArrival: true }));
}

export async function getRelatedBooks(book: Book, limit = 4) {
  "use cache";
  cacheLife("minutes");
  const cards = await apiGet<ApiBookCard[]>(
    `/books/${encodeURIComponent(book.slug)}/related${toQuery({ limit })}`,
  );
  return cards.map((card) => toBook(card));
}

export async function getReviewsByBook(slug: string) {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await apiFetch<PagedResponse<ApiReview>>(
      `/books/${encodeURIComponent(slug)}/reviews${toQuery({ limit: 50 })}`,
    );
    return res.data.map(toReview);
  } catch {
    return [];
  }
}

// ---------- Categories ----------

/** Top-level shelves (a parent category also contains its children's books). */
export async function getCategories() {
  "use cache";
  cacheLife("minutes");
  const tree = await apiGet<ApiCategory[]>("/categories");
  return tree.map(toCategory);
}

export async function getCategoryBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  if (!slug) return undefined;
  const category = await apiGetOptional<ApiCategory>(`/categories/${encodeURIComponent(slug)}`);
  return category ? toCategory(category) : undefined;
}

async function getFacets() {
  "use cache";
  cacheLife("minutes");
  return apiGet<ApiFacets>("/books/facets");
}

export async function getCategoryBookCounts() {
  const facets = await getFacets();
  return Object.fromEntries(facets.categories.map((c) => [c.slug, c.count])) as Record<string, number>;
}

// ---------- Authors ----------

export async function getAuthors() {
  "use cache";
  cacheLife("minutes");
  const [res, facets] = await Promise.all([
    apiFetch<PagedResponse<ApiAuthor>>(`/authors${toQuery({ limit: 100 })}`),
    getFacets(),
  ]);
  const counts = new Map(facets.authors.map((a) => [a.id, a.count]));
  return res.data.map((author) => ({ ...toAuthor(author), bookCount: counts.get(author.id) ?? 0 }));
}

export async function getAuthorById(id: string) {
  "use cache";
  cacheLife("minutes");
  try {
    const author = await apiGetOptional<ApiAuthor>(`/authors/${encodeURIComponent(id)}`);
    return author ? toAuthor(author) : undefined;
  } catch {
    // A non-UUID id is rejected with 422; treat it as not found.
    return undefined;
  }
}

export async function getBooksByAuthor(authorId: string) {
  "use cache";
  cacheLife("minutes");
  const res = await apiFetch<PagedResponse<ApiBookCard>>(
    `/authors/${encodeURIComponent(authorId)}/books${toQuery({ limit: 100 })}`,
  );
  return res.data.map((card) => toBook(card));
}

// ---------- Search ----------

export async function search(q: string) {
  "use cache";
  cacheLife("minutes");
  const term = q.trim();
  if (!term) return { books: [], authors: [], categories: [] };

  // The backend requires at least 2 characters for book search.
  const [books, authors, categories] = await Promise.all([
    term.length >= 2
      ? apiFetch<PagedResponse<ApiBookCard>>(`/books${toQuery({ q: term, limit: 24 })}`).then((r) =>
          r.data.map((card) => toBook(card)),
        )
      : Promise.resolve([]),
    apiFetch<PagedResponse<ApiAuthor>>(`/authors${toQuery({ q: term, limit: 12 })}`).then((r) =>
      r.data.map(toAuthor),
    ),
    getCategories(),
  ]);
  const lower = term.toLowerCase();
  return {
    books,
    authors,
    categories: categories.filter((c) => c.name.toLowerCase().includes(lower)),
  };
}

// ---------- Blog (mock, no backend endpoint yet) ----------

export async function getBlogPosts() {
  return blogPosts;
}

export async function getBlogPostById(id: string) {
  return blogPosts.find((post) => post.id === id);
}
