import { ApiError, apiFetch } from "@/lib/api/client";
import { blogPosts } from "@/lib/data/catalog";
import type { Author, Book, BookSort, Category, CategoryIcon, CoverStyle, Review } from "@/types/book";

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

interface ApiEnvelope<T> {
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface BackendBrief {
  id: string;
  name: string;
  slug: string;
}

interface BackendBookCard {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  authors: BackendBrief[];
  price: number;
  salePrice: number | null;
  ratingAvg: number;
  ratingCount: number;
  favoriteCount: number;
  stock: number;
  inStock: boolean;
}

interface BackendBookDetail extends BackendBookCard {
  description: string | null;
  categories: BackendBrief[];
  publisher: BackendBrief | null;
  pageCount: number | null;
  publishYear: number | null;
  language: string;
  status: string;
  viewCount: number;
  soldCount: number;
  related: BackendBookCard[];
}

interface BackendCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  children?: BackendCategory[];
}

interface BackendAuthor {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  avatarUrl: string | null;
}

interface BackendReview {
  id: string;
  author: { id: string; fullName: string; avatarUrl: string | null };
  bookId: string;
  rating: number;
  title: string | null;
  content: string | null;
  createdAt: string;
}

interface BackendFacets {
  categories: Array<BackendBrief & { count: number }>;
}

const COVER_PALETTES: CoverStyle[] = [
  { bg: "#223854", fg: "#F8F6F0", accent: "#DAAF62" },
  { bg: "#2B3D32", fg: "#F5F3EE", accent: "#C9A86A" },
  { bg: "#4C3E36", fg: "#FAF5EE", accent: "#DEB887" },
  { bg: "#2A1A4E", fg: "#F2F6FF", accent: "#84D2FF" },
  { bg: "#9C3852", fg: "#FFF8FA", accent: "#FCD0DA" },
];

function pickCoverStyle(seed: string): CoverStyle {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return COVER_PALETTES[Math.abs(hash) % COVER_PALETTES.length];
}

function sanitizeCoverUrl(url: string | null): string | undefined {
  if (!url || url.includes("example.com")) return undefined;
  return url;
}

function mapBook(dto: BackendBookCard | BackendBookDetail, fallbackCategorySlug = ""): Book {
  const detail = dto as Partial<BackendBookDetail>;
  const effectivePrice = dto.salePrice ?? dto.price;
  const originalPrice = dto.salePrice !== null && dto.salePrice < dto.price ? dto.price : undefined;
  const primaryAuthor = dto.authors?.[0];
  const primaryCategory = detail.categories?.[0];

  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    authorId: primaryAuthor?.id ?? "",
    authorName: dto.authors?.map((a) => a.name).join(", ") || "Nhiều tác giả",
    categorySlug: primaryCategory?.slug ?? fallbackCategorySlug,
    price: effectivePrice,
    originalPrice,
    rating: Number(dto.ratingAvg) || 0,
    reviewCount: dto.ratingCount ?? 0,
    badge: originalPrice ? "Sale" : undefined,
    isBestseller: (detail.soldCount ?? 0) > 1000,
    isNewArrival: (detail.publishYear ?? 0) >= 2020,
    description: detail.description ?? "",
    format: "Hardcover",
    pages: detail.pageCount ?? 0,
    publisher: detail.publisher?.name ?? "",
    publishedYear: detail.publishYear ?? 0,
    language: detail.language ?? "vi",
    isbn: "",
    stock: dto.stock ?? 0,
    cover: pickCoverStyle(dto.id),
    coverImage: sanitizeCoverUrl(dto.coverUrl),
  };
}

const CATEGORY_ICONS: CategoryIcon[] = [
  "fiction",
  "business",
  "technology",
  "psychology",
  "self-development",
  "romance",
];

function pickCategoryIcon(slug: string, index: number): CategoryIcon {
  if (slug.includes("lang-man") || slug.includes("romance")) return "romance";
  if (slug.includes("khoa-hoc") || slug.includes("technology")) return "technology";
  if (slug.includes("phi-hu-cau") || slug.includes("business")) return "business";
  if (slug.includes("hoi-ky") || slug.includes("psychology")) return "psychology";
  if (slug.includes("thieu-nhi") || slug.includes("tuoi-moi-lon")) return "self-development";
  return CATEGORY_ICONS[index % CATEGORY_ICONS.length];
}

function mapCategory(dto: BackendCategory, index: number): Category {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    description: "",
    icon: pickCategoryIcon(dto.slug, index),
  };
}

function mapAuthor(dto: BackendAuthor): Author {
  return {
    id: dto.id,
    name: dto.name,
    bio: dto.bio ?? "",
    nationality: "",
    born: "",
  };
}

const SORT_MAP: Record<BookSort, string> = {
  featured: "sold_desc",
  newest: "created_desc",
  "price-asc": "price_asc",
  "price-desc": "price_desc",
  rating: "rating_desc",
};

export function isBookSort(value: string | undefined): value is BookSort {
  return value !== undefined && value in SORT_MAP;
}

export async function getBooks({
  category,
  q,
  sort = "featured",
  page = 1,
}: BookQuery = {}): Promise<Paginated<Book>> {
  const params = new URLSearchParams();
  params.set("page", String(Math.max(1, page)));
  params.set("limit", String(PAGE_SIZE));
  params.set("sort", SORT_MAP[sort]);
  const trimmedQ = q?.trim();
  if (trimmedQ && trimmedQ.length >= 2) {
    params.set("q", trimmedQ);
  }

  const endpoint = category
    ? `/categories/${encodeURIComponent(category)}/books?${params.toString()}`
    : `/books?${params.toString()}`;

  try {
    const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>(endpoint);
    const total = res.meta?.total ?? res.data.length;
    const totalPages = Math.max(1, res.meta?.totalPages ?? Math.ceil(total / PAGE_SIZE));
    return {
      items: res.data.map((b) => mapBook(b, category ?? "")),
      total,
      page: res.meta?.page ?? page,
      totalPages,
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return { items: [], total: 0, page: 1, totalPages: 1 };
    }
    throw err;
  }
}

export async function getAllBooks(): Promise<Book[]> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>("/books?limit=100");
    return res.data.map((b) => mapBook(b));
  } catch {
    return [];
  }
}

export async function getBookBySlug(slug: string): Promise<Book | undefined> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendBookDetail>>(
      `/books/${encodeURIComponent(slug)}`,
    );
    return mapBook(res.data);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return undefined;
    throw err;
  }
}

export async function getBestSellers(limit = 5): Promise<Book[]> {
  const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>(
    `/books/best-sellers?limit=${limit}`,
  );
  return res.data.map((b) => mapBook(b));
}

export async function getNewArrivals(limit = 4): Promise<Book[]> {
  const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>(
    `/books/new-arrivals?limit=${limit}`,
  );
  return res.data.map((b) => mapBook(b));
}

export async function getRelatedBooks(book: Book, limit = 4): Promise<Book[]> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>(
      `/books/${encodeURIComponent(book.slug)}/related?limit=${limit}`,
    );
    return res.data.map((b) => mapBook(b, book.categorySlug));
  } catch {
    return [];
  }
}

export async function getCategories(): Promise<Category[]> {
  const res = await apiFetch<ApiEnvelope<BackendCategory[]>>("/categories");
  const flat: BackendCategory[] = [];
  for (const cat of res.data) {
    flat.push(cat);
    if (cat.children?.length) {
      flat.push(...cat.children);
    }
  }
  return flat.map(mapCategory);
}

export async function getCategoryBySlug(slug: string): Promise<Category | undefined> {
  if (!slug) return undefined;
  try {
    const res = await apiFetch<ApiEnvelope<BackendCategory>>(
      `/categories/${encodeURIComponent(slug)}`,
    );
    return mapCategory(res.data, 0);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return undefined;
    throw err;
  }
}

export async function getCategoryBookCounts(): Promise<Record<string, number>> {
  const res = await apiFetch<ApiEnvelope<BackendFacets>>("/books/facets");
  const counts: Record<string, number> = {};
  for (const cat of res.data.categories) {
    counts[cat.slug] = cat.count;
  }
  return counts;
}

export async function getAuthors(): Promise<Array<Author & { bookCount: number }>> {
  const res = await apiFetch<ApiEnvelope<BackendAuthor[]>>("/authors?limit=100");
  return res.data.map((a) => ({ ...mapAuthor(a), bookCount: 0 }));
}

export async function getAuthorById(id: string): Promise<Author | undefined> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendAuthor>>(
      `/authors/${encodeURIComponent(id)}`,
    );
    return mapAuthor(res.data);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      return undefined;
    }
    throw err;
  }
}

export async function getBooksByAuthor(authorId: string): Promise<Book[]> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendBookCard[]>>(
      `/authors/${encodeURIComponent(authorId)}/books?limit=50`,
    );
    return res.data.map((b) => mapBook(b));
  } catch {
    return [];
  }
}

export async function getReviewsByBook(slug: string): Promise<Review[]> {
  try {
    const res = await apiFetch<ApiEnvelope<BackendReview[]>>(
      `/books/${encodeURIComponent(slug)}/reviews?limit=20`,
    );
    return res.data.map((r) => ({
      id: r.id,
      bookId: r.bookId,
      userName: r.author.fullName,
      rating: r.rating,
      title: r.title ?? "",
      content: r.content ?? "",
      date: r.createdAt.slice(0, 10),
    }));
  } catch {
    return [];
  }
}

export async function getBlogPosts() {
  return blogPosts;
}

export async function getBlogPostById(id: string) {
  return blogPosts.find((post) => post.id === id);
}

export async function search(q: string) {
  const term = q.trim();
  if (term.length < 2) return { books: [], authors: [], categories: [] };

  const [booksRes, authorsRes, allCategories] = await Promise.all([
    apiFetch<ApiEnvelope<BackendBookCard[]>>(
      `/books?q=${encodeURIComponent(term)}&limit=20`,
    ).catch(() => ({ data: [] as BackendBookCard[] })),
    apiFetch<ApiEnvelope<BackendAuthor[]>>(
      `/authors?q=${encodeURIComponent(term)}&limit=20`,
    ).catch(() => ({ data: [] as BackendAuthor[] })),
    getCategories().catch(() => [] as Category[]),
  ]);

  const lower = term.toLowerCase();
  return {
    books: booksRes.data.map((b) => mapBook(b)),
    authors: authorsRes.data.map(mapAuthor),
    categories: allCategories.filter((c) => c.name.toLowerCase().includes(lower)),
  };
}
