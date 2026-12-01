/**
 * Chuyển đổi giữa dữ liệu Book và giá trị form (toàn chuỗi),
 * cùng với kiểm tra hợp lệ. Tách khỏi component để dễ đọc và dễ test.
 */
import type { Book, BookDetails, BookInput, PublicationStatus } from './types'

// ---------- Form chính ----------

export type BookFormValues = {
  title: string
  categoryId: string
  authorId: string
  price: string
  stock: string
  status: PublicationStatus
}

export type BookFormErrors = Partial<Record<keyof BookFormValues, string>>

export function toBookFormValues(book?: Book): BookFormValues {
  return {
    title: book?.title ?? '',
    categoryId: book?.categoryIds[0] ?? '',
    authorId: book?.authorIds[0] ?? '',
    price: book ? String(book.price) : '',
    stock: book ? String(book.stock) : '0',
    status: book?.status ?? 'hidden',
  }
}

/** Số nguyên ≥ min, hoặc null nếu không hợp lệ / để trống. */
function parseInteger(value: string, min = 0): number | null {
  if (value.trim() === '') return null
  const number = Number(value)
  return Number.isInteger(number) && number >= min ? number : null
}

export function validateBookForm(values: BookFormValues, details: BookDetails): BookFormErrors {
  const errors: BookFormErrors = {}
  const price = parseInteger(values.price)

  if (!values.title.trim()) errors.title = 'Title is required.'
  if (!values.categoryId) errors.categoryId = 'Select a category.'
  if (!values.authorId) errors.authorId = 'Select an author.'
  if (price === null) errors.price = 'Enter a whole amount in VND.'
  else if (details.salePrice !== null && details.salePrice > price) {
    errors.price = 'Price is lower than the sale price in book details.'
  }
  if (parseInteger(values.stock) === null) errors.stock = 'Stock must be a whole number ≥ 0.'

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
  const year = parseInteger(values.publishYear, 1000)
  if (values.publishYear.trim() && (year === null || year > 3000)) errors.publishYear = 'Enter a 4-digit year.'
  if (values.pageCount.trim() && parseInteger(values.pageCount, 1) === null) {
    errors.pageCount = 'Enter a whole number ≥ 1.'
  }
  if (values.salePrice.trim() && parseInteger(values.salePrice) === null) {
    errors.salePrice = 'Enter a whole amount in VND.'
  }
  return errors
}

export function fromDetailsFormValues(values: BookDetailsFormValues): BookDetails {
  return {
    publisherId: values.publisherId || null,
    publishYear: parseInteger(values.publishYear, 1000),
    pageCount: parseInteger(values.pageCount, 1),
    language: values.language,
    salePrice: parseInteger(values.salePrice),
    description: values.description.trim(),
  }
}

// ---------- Gộp lại thành dữ liệu gửi API ----------

/** Thay phần tử đầu, giữ nguyên các phần tử còn lại. */
function replaceFirst(current: readonly string[], first: string): string[] {
  return [first, ...current.slice(1).filter((id) => id !== first)]
}

export function toBookInput(
  values: BookFormValues,
  details: BookDetails,
  coverUrl: string | null,
  book?: Book,
): BookInput {
  return {
    title: values.title.trim(),
    categoryIds: replaceFirst(book?.categoryIds ?? [], values.categoryId),
    authorIds: replaceFirst(book?.authorIds ?? [], values.authorId),
    price: Number(values.price),
    stock: Number(values.stock),
    status: values.status,
    coverUrl,
    details,
  }
}
