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

function toList(value: string | string[] | undefined) {
  const values = (Array.isArray(value) ? value : [value])
    .flatMap((raw) => raw?.split(",") ?? [])
    .map((raw) => raw.trim())
    .filter(Boolean);
  return values.length ? [...new Set(values)] : undefined;
}

function toIds(value: string | string[] | undefined) {
  const ids = toList(value)?.filter((id) => UUID.test(id));
  return ids?.length ? ids : undefined;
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
    category: toList(params.category),
    minPrice,
    maxPrice,
    minRating: rating >= 1 && rating <= 5 ? rating : undefined,
    authorId: toIds(params.authorId),
    publisherId: toIds(params.publisherId),
  };
}

/** URL params for the given filters; the default sort is left out. */
export function bookFilterParams(filters: BookFilters, sort: BookSort): Record<string, string | undefined> {
  return {
    category: filters.category?.join(","),
    minPrice: filters.minPrice?.toString(),
    maxPrice: filters.maxPrice?.toString(),
    minRating: filters.minRating?.toString(),
    authorId: filters.authorId?.join(","),
    publisherId: filters.publisherId?.join(","),
    sort: sort === "featured" ? undefined : sort,
  };
}
