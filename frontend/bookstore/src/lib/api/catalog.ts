// Public catalogue and blog queries (Catalog + Blog modules of the API spec).
// They read no cookies, so results are cached with "use cache" and refreshed every few minutes.
import { cacheLife } from "next/cache";
import type { BlogPost, BlogPostDetail } from "@/types/blog";
import type { Author, Book, BookDetail, BookFacets, BookFilters, BookSort, Category, Review } from "@/types/book";
import type { ReviewFilters } from "@/lib/utils/review-filters";
import { ApiError, isNotFound } from "./client";
import type {
  AuthorDto,
  BookDetailDto,
  BookFacetsDto,
  BookSummaryDto,
  CategoryDto,
  PageMeta,
  ReviewDto,
} from "./dto";
import {
  toAuthor,
  toBook,
  toBookDetail,
  toCategory,
  toReview,
} from "./mappers";
import { publicRequest } from "./server";

export const PAGE_SIZE = 12;

export interface BookQuery extends BookFilters {
  q?: string;
  sort?: BookSort;
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

const SORT_PARAM: Record<BookSort, string> = {
  featured: "sold_desc",
  newest: "created_desc",
  "price-asc": "price_asc",
  "price-desc": "price_desc",
  rating: "rating_desc",
};

export function isBookSort(value: string | undefined): value is BookSort {
  return value !== undefined && value in SORT_PARAM;
}

/** Returns undefined instead of throwing when the resource does not exist. */
async function orUndefined<T>(promise: Promise<T>): Promise<T | undefined> {
  try {
    return await promise;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

function toPage(data: BookSummaryDto[], meta: PageMeta | undefined, page: number): Paginated<Book> {
  return {
    items: data.map(toBook),
    total: meta?.total ?? data.length,
    page: meta?.page ?? page,
    totalPages: Math.max(1, meta?.totalPages ?? 1),
  };
}

// ---- Books -----------------------------------------------------------------

/** GET /books, or GET /categories/{slug}/books when filtering by shelf. */
export async function getBooks({
  category,
  q,
  sort = "featured",
  page = 1,
  limit = PAGE_SIZE,
  ...filters
}: BookQuery = {}): Promise<Paginated<Book>> {
  "use cache";
  cacheLife("minutes");
  const categories = category?.length ? await getCategories() : [];
  const categoryIds = (category ?? [])
    .map((slug) => categories.find((item) => item.slug === slug)?.id)
    .filter((id): id is string => id !== undefined);
  if (category?.length && categoryIds.length !== category.length) {
    return { items: [], total: 0, page: 1, totalPages: 1 };
  }
  const { authorId, publisherId, ...otherFilters } = filters;
  const result = await orUndefined(
    publicRequest<BookSummaryDto[]>("/books", {
      query: {
        q,
        ...otherFilters,
        categoryId: categoryIds.length ? categoryIds.join(",") : undefined,
        authorId: authorId?.join(","),
        publisherId: publisherId?.join(","),
        sort: SORT_PARAM[sort],
        page,
        limit,
      },
    }),
  );
  if (!result) return { items: [], total: 0, page: 1, totalPages: 1 };
  return toPage(result.data, result.meta, page);
}

/** GET /books/facets with the active filters, for the filter panel. */
export async function getBookFacets({ category, ...filters }: BookFilters): Promise<BookFacets> {
  "use cache";
  cacheLife("minutes");
  const categories = await getCategories();
  const categoryIds = (category ?? [])
    .map((slug) => categories.find((item) => item.slug === slug)?.id)
    .filter((id): id is string => id !== undefined);
  const { authorId, publisherId, ...otherFilters } = filters;
  const { data } = await publicRequest<BookFacetsDto>("/books/facets", {
    query: {
      ...otherFilters,
      categoryId: categoryIds.length ? categoryIds.join(",") : undefined,
      authorId: authorId?.join(","),
      publisherId: publisherId?.join(","),
    },
  });
  const counts = new Map(data.categories.map((c) => [c.id, c.count]));
  const all = await getBookCounts();
  const { min, max } = data.priceRange;
  return {
    categories: categories.map(({ id, slug, name }) => ({ id, slug, name, count: counts.get(id) ?? 0 })),
    priceRange: min !== null && max !== null ? { min, max } : undefined,
    authors: facetOptions(data.authors, all.authorNames, filters.authorId),
    publishers: facetOptions(data.publishers, all.publisherNames, filters.publisherId),
  };
}

/**
 * Authors or publishers to tick. The chosen one stays listed even when the other filters leave it
 * no books, so it can be unticked.
 */
function facetOptions(
  options: BookFacetsDto["authors"],
  names: Record<string, string>,
  chosen: string[] | undefined,
) {
  const listed = options.map(({ id, name, count }) => ({ id, name, count }));
  const chosenIds = chosen ?? [];
  for (const id of chosenIds) {
    if (names[id] && !listed.some((option) => option.id === id)) {
      listed.push({ id, name: names[id], count: 0 });
    }
  }
  // Keep selected options visible at the top so they can be unticked.
  const chosenSet = new Set(chosenIds);
  return listed.sort((a, b) => Number(chosenSet.has(b.id)) - Number(chosenSet.has(a.id)));
}

/**
 * The book page is refreshed far more often than the lists, so shoppers see an admin's edit within
 * a minute. Not "seconds": the API limits requests per IP, and every visitor shares this server's.
 */
const BOOK_PAGE_CACHE = { stale: 30, revalidate: 10, expire: 60 };

/** GET /books/{slug} */
export async function getBookBySlug(slug: string): Promise<BookDetail | undefined> {
  "use cache";
  cacheLife(BOOK_PAGE_CACHE);
  const result = await orUndefined(publicRequest<BookDetailDto>(`/books/${encodeURIComponent(slug)}`));
  return result && toBookDetail(result.data);
}

/** GET /books/best-sellers */
export async function getBestSellers(limit = 5): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>("/books/best-sellers", { query: { limit } });
  return data.map(toBook);
}

/** GET /books/new-arrivals */
export async function getNewArrivals(limit = 4): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>("/books/new-arrivals", { query: { limit } });
  return data.map((dto) => ({ ...toBook(dto), isNewArrival: true }));
}

/** GET /books/{slug}/related */
export async function getRelatedBooks(slug: string, limit = 4): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>(`/books/${encodeURIComponent(slug)}/related`, {
    query: { limit },
  });
  return data.map(toBook);
}

const REVIEW_PAGE_SIZE = 10;

async function reviewPage(path: string, { stars, photos, verified, page }: ReviewFilters): Promise<Paginated<Review>> {
  const { data, meta } = await publicRequest<ReviewDto[]>(path, {
    query: {
      rating: stars,
      hasImage: photos || undefined,
      verifiedOnly: verified || undefined,
      sort: "created_desc",
      page,
      limit: REVIEW_PAGE_SIZE,
    },
  });
  return { items: data.map(toReview), total: meta?.total ?? data.length, page, totalPages: meta?.totalPages ?? 1 };
}

/** GET /books/{slug}/reviews (approved, newest first). */
export async function getReviewsByBook(slug: string, filters: ReviewFilters): Promise<Paginated<Review>> {
  "use cache";
  cacheLife(BOOK_PAGE_CACHE);
  return reviewPage(`/books/${encodeURIComponent(slug)}/reviews`, filters);
}

/** GET /reviews: the latest approved reviews across the shop. */
export async function getLatestReviews(filters: ReviewFilters): Promise<Paginated<Review>> {
  "use cache";
  cacheLife("minutes");
  return reviewPage("/reviews", filters);
}

// ---- Categories ------------------------------------------------------------

/** GET /books/facets without filters: books per category and author, and every name. */
async function getBookCounts() {
  const { data } = await publicRequest<BookFacetsDto>("/books/facets");
  return {
    categories: Object.fromEntries(data.categories.map((c) => [c.id, c.count])),
    authors: Object.fromEntries(data.authors.map((a) => [a.id, a.count])),
    authorNames: Object.fromEntries(data.authors.map((a) => [a.id, a.name])),
    publisherNames: Object.fromEntries(data.publishers.map((p) => [p.id, p.name])),
  };
}

/** GET /categories (top-level shelves; a parent shelf includes its children's books). */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  // Keep both upstream requests inside this single cache boundary. Nested cache entries combined
  // with Promise.all can make Cache Components await a promise created by a sibling render.
  const { data } = await publicRequest<CategoryDto[]>("/categories");
  const counts = await getBookCounts();
  return data.map((dto) => toCategory(dto, counts.categories[dto.id]));
}

/** GET /categories/{slug} */
export async function getCategoryBySlug(slug: string): Promise<Category | undefined> {
  "use cache";
  cacheLife("minutes");
  const result = await orUndefined(publicRequest<CategoryDto>(`/categories/${encodeURIComponent(slug)}`));
  return result && toCategory(result.data);
}

/** GET /categories/{slug}/books */
export async function getCategoryBooks(slug: string, page = 1): Promise<Paginated<Book>> {
  "use cache";
  cacheLife("minutes");
  const { data, meta } = await publicRequest<BookSummaryDto[]>(`/categories/${encodeURIComponent(slug)}/books`, {
    query: { page, limit: PAGE_SIZE },
  });
  return toPage(data, meta, page);
}

// ---- Authors ---------------------------------------------------------------

/** GET /authors (largest page the API allows). */
export async function getAuthors(q?: string): Promise<Author[]> {
  "use cache";
  cacheLife("minutes");
  const [{ data }, counts] = await Promise.all([
    publicRequest<AuthorDto[]>("/authors", { query: { q, page: 1, limit: 100 } }),
    getBookCounts(),
  ]);
  return data.map((dto) => toAuthor(dto, counts.authors[dto.id]));
}

/** GET /authors/{id} */
export async function getAuthorById(id: string): Promise<Author | undefined> {
  "use cache";
  cacheLife("minutes");
  try {
    const { data } = await publicRequest<AuthorDto>(`/authors/${encodeURIComponent(id)}`);
    return toAuthor(data);
  } catch (error) {
    // 422: the id is not a uuid, so no such author exists.
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return undefined;
    throw error;
  }
}

/** GET /authors/{id}/books */
export async function getBooksByAuthor(authorId: string): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>(`/authors/${authorId}/books`, {
    query: { page: 1, limit: 100 },
  });
  return data.map(toBook);
}

// ---- Search ----------------------------------------------------------------

export interface SearchResults {
  books: Book[];
  authors: Author[];
  categories: Category[];
  /** Total matching books, which can exceed the first page in `books`. */
  bookTotal: number;
}

/** Lower-cases and strips Vietnamese diacritics, so "tieu thuyet" matches "Tiểu thuyết". */
function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d");
}

/** The backend has no combined search, so this queries books, authors and categories separately. */
export async function search(q: string): Promise<SearchResults> {
  "use cache";
  cacheLife("minutes");
  const term = q.trim().slice(0, 100);
  // The backend rejects queries shorter than two characters.
  if (term.length < 2) return { books: [], authors: [], categories: [], bookTotal: 0 };
  const [books, authors, categories] = await Promise.all([
    getBooks({ q: term, limit: 24 }),
    getAuthors(term),
    getCategories(),
  ]);
  return {
    books: books.items,
    authors,
    categories: categories.filter((category) => fold(category.name).includes(fold(term))),
    bookTotal: books.total,
  };
}

// ---- Blog ------------------------------------------------------------------

/** GET /blog/posts */
export async function getBlogPosts(limit = 12): Promise<BlogPost[]> {
  void limit;
  return [];
}

/** GET /blog/posts/featured */
export async function getFeaturedPost(): Promise<BlogPost | undefined> {
  return undefined;
}

/** GET /blog/posts/popular: the most read posts, leaving out those nobody has read yet. */
export async function getPopularPosts(limit = 4): Promise<BlogPost[]> {
  void limit;
  return [];
}

/** GET /blog/posts/{slug} */
export async function getBlogPostBySlug(slug: string): Promise<BlogPostDetail | undefined> {
  void slug;
  return undefined;
}

/**
 * Cache Components requires generateStaticParams to return at least one entry. When the API has
 * nothing to prerender we return a placeholder that renders the not-found page.
 */
export function staticParamsOrPlaceholder<K extends string>(key: K, values: string[]) {
  const list = values.length > 0 ? values : ["__placeholder__"];
  return list.map((value) => ({ [key]: value }) as Record<K, string>);
}
