// Public catalogue and blog queries (Catalog + Blog modules of the API spec).
// They read no cookies, so results are cached with "use cache" and refreshed every few minutes.
import { cacheLife } from "next/cache";
import type { BlogPost, BlogPostDetail } from "@/types/blog";
import type { Author, Book, BookDetail, BookSort, Category, Review } from "@/types/book";
import { isNotFound } from "./client";
import type {
  AuthorDetailDto,
  AuthorSummaryDto,
  BlogPostDetailDto,
  BlogPostDto,
  BookDetailDto,
  BookSummaryDto,
  CategoryDetailDto,
  CategoryListDto,
  ReviewDto,
  SearchCountsDto,
  SearchDto,
} from "./dto";
import {
  toAuthor,
  toAuthorDetail,
  toBlogPost,
  toBlogPostDetail,
  toBook,
  toBookDetail,
  toCategory,
  toReview,
} from "./mappers";
import { publicRequest } from "./server";

export const PAGE_SIZE = 12;

export interface BookQuery {
  category?: string;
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
  featured: "featured",
  newest: "newest",
  "price-asc": "price_asc",
  "price-desc": "price_desc",
  rating: "rating",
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

// ---- Books -----------------------------------------------------------------

/** GET /books */
export async function getBooks({
  category,
  q,
  sort = "featured",
  page = 1,
  limit = PAGE_SIZE,
}: BookQuery = {}): Promise<Paginated<Book>> {
  "use cache";
  cacheLife("minutes");
  const { data, meta } = await publicRequest<BookSummaryDto[]>("/books", {
    query: { category, q, sort: SORT_PARAM[sort], page, limit },
  });
  return {
    items: data.map(toBook),
    total: meta?.total ?? data.length,
    page: meta?.page ?? page,
    totalPages: Math.max(1, meta?.totalPages ?? 1),
  };
}

/** GET /books/{id} — accepts a uuid or a slug. */
export async function getBookBySlug(slug: string): Promise<BookDetail | undefined> {
  "use cache";
  cacheLife("minutes");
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

/** GET /books/{id}/related */
export async function getRelatedBooks(bookId: string, limit = 4): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>(`/books/${bookId}/related`, { query: { limit } });
  return data.map(toBook);
}

/** GET /books/{id}/reviews (first page, newest first). */
export async function getReviewsByBook(bookId: string, limit = 12): Promise<Review[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<ReviewDto[]>(`/books/${bookId}/reviews`, {
    query: { sort: "newest", page: 1, limit },
  });
  return data.map(toReview);
}

// ---- Categories ------------------------------------------------------------

/** GET /categories */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<CategoryListDto>("/categories");
  return data.items.map(toCategory);
}

/** GET /categories/{slug} */
export async function getCategoryBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  const result = await orUndefined(publicRequest<CategoryDetailDto>(`/categories/${encodeURIComponent(slug)}`));
  return result?.data;
}

/** GET /categories/{slug}/books */
export async function getCategoryBooks(slug: string, page = 1): Promise<Paginated<Book>> {
  "use cache";
  cacheLife("minutes");
  const { data, meta } = await publicRequest<BookSummaryDto[]>(`/categories/${encodeURIComponent(slug)}/books`, {
    query: { page, limit: PAGE_SIZE },
  });
  return {
    items: data.map(toBook),
    total: meta?.total ?? data.length,
    page: meta?.page ?? page,
    totalPages: Math.max(1, meta?.totalPages ?? 1),
  };
}

// ---- Authors ---------------------------------------------------------------

/** GET /authors (largest page the API allows). */
export async function getAuthors(): Promise<Author[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<AuthorSummaryDto[]>("/authors", { query: { page: 1, limit: 50 } });
  return data.map(toAuthor);
}

/** GET /authors/{id} */
export async function getAuthorById(id: string) {
  "use cache";
  cacheLife("minutes");
  const result = await orUndefined(publicRequest<AuthorDetailDto>(`/authors/${encodeURIComponent(id)}`));
  return result && toAuthorDetail(result.data);
}

/** GET /authors/{id}/books */
export async function getBooksByAuthor(authorId: string): Promise<Book[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BookSummaryDto[]>(`/authors/${authorId}/books`, {
    query: { page: 1, limit: 50 },
  });
  return data.map(toBook);
}

// ---- Search ----------------------------------------------------------------

export interface SearchResults {
  books: Book[];
  authors: Author[];
  collections: { slug: string; name: string; count: number }[];
  counts: { books: number; authors: number; collections: number };
  suggestions: string[];
}

/** GET /search */
export async function search(q: string): Promise<SearchResults> {
  "use cache";
  cacheLife("minutes");
  const term = q.trim();
  if (!term) {
    return { books: [], authors: [], collections: [], counts: { books: 0, authors: 0, collections: 0 }, suggestions: [] };
  }
  const result = await publicRequest<SearchDto>("/search", { query: { q: term, type: "all", page: 1, limit: 24 } });
  const counts = result.counts as SearchCountsDto | undefined;
  const { books, authors, collections } = result.data;
  return {
    books: books.map(toBook),
    authors: authors.map((author) => ({ id: author.id, name: author.name, meta: "", bio: "", bookCount: author.bookCount })),
    collections,
    counts: {
      books: counts?.books ?? books.length,
      authors: counts?.authors ?? authors.length,
      collections: counts?.collections ?? collections.length,
    },
    suggestions: (result.suggestions as string[] | undefined) ?? [],
  };
}

// ---- Blog ------------------------------------------------------------------

/** GET /blog/posts */
export async function getBlogPosts(limit = 12): Promise<BlogPost[]> {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicRequest<BlogPostDto[]>("/blog/posts", { query: { page: 1, limit } });
  return data.map(toBlogPost);
}

/** GET /blog/posts/featured */
export async function getFeaturedPost(): Promise<BlogPost | undefined> {
  "use cache";
  cacheLife("minutes");
  const result = await orUndefined(publicRequest<BlogPostDto | null>("/blog/posts/featured"));
  return result?.data ? toBlogPost(result.data) : undefined;
}

/** GET /blog/posts/{slug} */
export async function getBlogPostBySlug(slug: string): Promise<BlogPostDetail | undefined> {
  "use cache";
  cacheLife("minutes");
  const result = await orUndefined(publicRequest<BlogPostDetailDto>(`/blog/posts/${encodeURIComponent(slug)}`));
  return result && toBlogPostDetail(result.data);
}

/**
 * Cache Components requires generateStaticParams to return at least one entry. When the API has
 * nothing to prerender we return a placeholder that renders the not-found page.
 */
export function staticParamsOrPlaceholder<K extends string>(key: K, values: string[]) {
  const list = values.length > 0 ? values : ["__placeholder__"];
  return list.map((value) => ({ [key]: value }) as Record<K, string>);
}
