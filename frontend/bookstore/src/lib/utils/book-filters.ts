import type { BookFilters, BookSort } from "@/types/book";

type RawParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toPrice(value: string | string[] | undefined) {
  const raw = firstParam(value);
  if (!raw) return undefined;
  const price = Number(raw);
  return Number.isSafeInteger(price) && price >= 0 ? price : undefined;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toId(value: string | string[] | undefined) {
  const raw = firstParam(value);
  return raw && UUID.test(raw) ? raw : undefined;
}

/** Reads the filters from the URL, dropping values the API would reject. */
export function parseBookFilters(params: RawParams): BookFilters {
  let minPrice = toPrice(params.minPrice);
  let maxPrice = toPrice(params.maxPrice);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  const rating = Number(firstParam(params.minRating));
  return {
    category: firstParam(params.category) || undefined,
    minPrice,
    maxPrice,
    minRating: rating >= 1 && rating <= 5 ? rating : undefined,
    inStock: firstParam(params.inStock) === "true" ? true : undefined,
    authorId: toId(params.authorId),
    publisherId: toId(params.publisherId),
  };
}

/** URL params for the given filters; the default sort is left out. */
export function bookFilterParams(filters: BookFilters, sort: BookSort): Record<string, string | undefined> {
  return {
    category: filters.category,
    minPrice: filters.minPrice?.toString(),
    maxPrice: filters.maxPrice?.toString(),
    minRating: filters.minRating?.toString(),
    inStock: filters.inStock ? "true" : undefined,
    authorId: filters.authorId,
    publisherId: filters.publisherId,
    sort: sort === "featured" ? undefined : sort,
  };
}
