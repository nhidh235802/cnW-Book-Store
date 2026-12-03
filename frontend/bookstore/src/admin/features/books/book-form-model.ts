/**
 * Chuyển đổi giữa dữ liệu Book và giá trị form (toàn chuỗi),
 * cùng với kiểm tra hợp lệ. Tách khỏi component để dễ đọc và dễ test.
 */
import type { Book, BookDetails, BookInput, PublicationStatus } from './types'

/** Giới hạn của backend (`admin-books.dto.ts`) — kiểm tra ở form để báo lỗi ngay thay vì chờ 422. */
export const BOOK_LIMITS = {
  title: 255,
  price: 1_000_000_000,
  initialStock: 1_000_000,
  pageCount: 100_000,
  yearMin: 1000,
  yearMax: 3000,
  description: 20_000,
  /** Số tác giả / số danh mục tối đa của một sách. */
  links: 10,
  /** Số ảnh gallery tối đa. */
  images: 10,
} as const

// ---------- Form chính ----------

export type BookFormValues = {
  title: string
  price: string
  stock: string
  status: PublicationStatus
}

/** Tác giả và danh mục (nhiều lựa chọn, nên không nằm trong `BookFormValues` toàn chuỗi). */
export interface BookLinks {
  authorIds: string[]
  categoryIds: string[]
}

export type BookFormErrors = Partial<Record<keyof BookFormValues | keyof BookLinks, string>>

export function toBookFormValues(book?: Book): BookFormValues {
  return {
    title: book?.title ?? '',
    price: book ? String(book.price) : '',
    stock: book ? String(book.stock) : '0',
    status: book?.status ?? 'hidden',
  }
}

export function toBookLinks(book?: Book): BookLinks {
  return { authorIds: book?.authorIds ?? [], categoryIds: book?.categoryIds ?? [] }
}

/** Số nguyên trong [min, max], hoặc null nếu không hợp lệ / để trống. */
function parseInteger(value: string, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
  if (value.trim() === '') return null
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max ? number : null
}

export function validateBookForm(
  values: BookFormValues,
  details: BookDetails,
  links: BookLinks,
  isEdit: boolean,
): BookFormErrors {
  const errors: BookFormErrors = {}
  const price = parseInteger(values.price, 0, BOOK_LIMITS.price)

  if (!values.title.trim()) errors.title = 'Title is required.'
  if (links.categoryIds.length === 0) errors.categoryIds = 'Select at least one category.'
  if (links.authorIds.length === 0) errors.authorIds = 'Select at least one author.'
  if (price === null) errors.price = `Enter a whole amount in VND, up to ${BOOK_LIMITS.price.toLocaleString('en-US')}.`
  else if (details.salePrice !== null && details.salePrice > price) {
    errors.price = 'Price is lower than the sale price in book details.'
  }
  // Tồn kho chỉ gửi khi tạo mới (khi sửa, ô này bị khóa và đổi ở Inventory).
  if (!isEdit && parseInteger(values.stock, 0, BOOK_LIMITS.initialStock) === null) {
    errors.stock = `Stock must be a whole number from 0 to ${BOOK_LIMITS.initialStock.toLocaleString('en-US')}.`
  }

  return errors
}

// ---------- Thông tin bổ sung (dialog "Additional book details") ----------

export type BookDetailsFormValues = {
  publisherId: string
  publishYear: string
  pageCount: string
  language: string
  salePrice: string
  description: string
}

export type BookDetailsFormErrors = Partial<Record<keyof BookDetailsFormValues, string>>

export const DEFAULT_BOOK_DETAILS: BookDetails = {
  publisherId: null,
  publishYear: null,
  pageCount: null,
  language: 'vi',
  salePrice: null,
  description: '',
}

const numberText = (value: number | null) => (value === null ? '' : String(value))

export function toDetailsFormValues(details: BookDetails): BookDetailsFormValues {
  return {
    publisherId: details.publisherId ?? '',
    publishYear: numberText(details.publishYear),
    pageCount: numberText(details.pageCount),
    language: details.language,
    salePrice: numberText(details.salePrice),
    description: details.description,
  }
}

export function validateDetailsForm(values: BookDetailsFormValues): BookDetailsFormErrors {
  const errors: BookDetailsFormErrors = {}
  const year = parseInteger(values.publishYear, BOOK_LIMITS.yearMin, BOOK_LIMITS.yearMax)
  if (values.publishYear.trim() && year === null) {
    errors.publishYear = `Enter a year between ${BOOK_LIMITS.yearMin} and ${BOOK_LIMITS.yearMax}.`
  }
  if (values.pageCount.trim() && parseInteger(values.pageCount, 1, BOOK_LIMITS.pageCount) === null) {
    errors.pageCount = `Enter a whole number from 1 to ${BOOK_LIMITS.pageCount.toLocaleString('en-US')}.`
  }
  if (values.salePrice.trim() && parseInteger(values.salePrice, 0, BOOK_LIMITS.price) === null) {
    errors.salePrice = `Enter a whole amount in VND, up to ${BOOK_LIMITS.price.toLocaleString('en-US')}.`
  }
  if (values.description.trim().length > BOOK_LIMITS.description) {
    errors.description = `Keep the description under ${BOOK_LIMITS.description.toLocaleString('en-US')} characters.`
  }
  return errors
}

export function fromDetailsFormValues(values: BookDetailsFormValues): BookDetails {
  return {
    publisherId: values.publisherId || null,
    publishYear: parseInteger(values.publishYear, BOOK_LIMITS.yearMin, BOOK_LIMITS.yearMax),
    pageCount: parseInteger(values.pageCount, 1, BOOK_LIMITS.pageCount),
    language: values.language,
    salePrice: parseInteger(values.salePrice, 0, BOOK_LIMITS.price),
    description: values.description.trim(),
  }
}

// ---------- Gộp lại thành dữ liệu gửi API ----------

export function toBookInput(
  values: BookFormValues,
  details: BookDetails,
  links: BookLinks,
  coverUrl: string | null,
  imageUrls: string[],
): BookInput {
  return {
    title: values.title.trim(),
    categoryIds: links.categoryIds,
    authorIds: links.authorIds,
    price: Number(values.price),
    stock: Number(values.stock),
    status: values.status,
    coverUrl,
    imageUrls,
    details,
  }
}
