// Catalogue queries. They read mock data for now; swap the bodies for apiFetch
// calls once the backend endpoints exist — the signatures stay the same.
import { authors, blogPosts, books, categories, reviews } from "@/lib/data/catalog";
import type { Book, BookSort } from "@/types/book";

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

function matches(book: Book, q: string) {
  const term = q.toLowerCase();
  return (
    book.title.toLowerCase().includes(term) ||
    book.authorName.toLowerCase().includes(term) ||
    book.isbn.includes(term)
  );
}

const sorters: Record<BookSort, (a: Book, b: Book) => number> = {
  featured: (a, b) => b.reviewCount - a.reviewCount,
  newest: (a, b) => b.publishedYear - a.publishedYear,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
};

export function isBookSort(value: string | undefined): value is BookSort {
  return value !== undefined && value in sorters;
}

export async function getBooks({
  category,
  q,
  sort = "featured",
  page = 1,
}: BookQuery = {}): Promise<Paginated<Book>> {
  const filtered = books
    .filter((book) => !category || book.categorySlug === category)
    .filter((book) => !q || matches(book, q))
    .sort(sorters[sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    items: filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    total: filtered.length,
    page: current,
    totalPages,
  };
}

export async function getAllBooks() {
  return books;
}

export async function getBookBySlug(slug: string) {
  return books.find((book) => book.slug === slug);
}

export async function getBestSellers(limit = 5) {
  return books.filter((book) => book.isBestseller).slice(0, limit);
}

export async function getNewArrivals(limit = 4) {
  return books.filter((book) => book.isNewArrival).slice(0, limit);
}

export async function getRelatedBooks(book: Book, limit = 4) {
  return books
    .filter((b) => b.categorySlug === book.categorySlug && b.id !== book.id)
    .slice(0, limit);
}

export async function getCategories() {
  return categories;
}

export async function getCategoryBySlug(slug: string) {
  return categories.find((category) => category.slug === slug);
}

export async function getCategoryBookCounts() {
  const counts: Record<string, number> = {};
  for (const book of books) {
    counts[book.categorySlug] = (counts[book.categorySlug] ?? 0) + 1;
  }
  return counts;
}

export async function getAuthors() {
  return authors.map((author) => ({
    ...author,
    bookCount: books.filter((book) => book.authorId === author.id).length,
  }));
}

export async function getAuthorById(id: string) {
  return authors.find((author) => author.id === id);
}

export async function getBooksByAuthor(authorId: string) {
  return books.filter((book) => book.authorId === authorId);
}

export async function getReviewsByBook(bookId: string) {
  return reviews.filter((review) => review.bookId === bookId);
}

export async function getBlogPosts() {
  return blogPosts;
}

export async function getBlogPostById(id: string) {
  return blogPosts.find((post) => post.id === id);
}

export async function search(q: string) {
  const term = q.trim().toLowerCase();
  if (!term) return { books: [], authors: [], categories: [] };
  return {
    books: books.filter((book) => matches(book, term)),
    authors: authors.filter((author) => author.name.toLowerCase().includes(term)),
    categories: categories.filter((category) =>
      category.name.toLowerCase().includes(term),
    ),
  };
}
