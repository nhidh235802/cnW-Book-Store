/**
 * Chuyển đổi giữa dữ liệu Book và giá trị form (toàn chuỗi),
 * cùng với kiểm tra hợp lệ. Tách khỏi component để dễ đọc và dễ test.
 */
import type { Book, BookDetails, BookFormat, BookInput, PublicationStatus } from './types'

// ---------- Form chính ----------

export type BookFormValues = {
  title: string
  sku: string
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
    sku: book?.id ?? '',
    categoryId: book?.categoryId ?? '',
    authorId: book?.authorId ?? '',
    price: book ? book.price.toFixed(2) : '',
    stock: book ? String(book.stock) : '0',
    status: book?.status ?? 'draft',
  }
}

function parseNumber(value: string): number | null {
  if (value.trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function validateBookForm(values: BookFormValues): BookFormErrors {
  const errors: BookFormErrors = {}
  const price = parseNumber(values.price)
  const stock = parseNumber(values.stock)

  if (!values.title.trim()) errors.title = 'Title is required.'
  if (!values.sku.trim()) errors.sku = 'SKU is required.'
  if (!values.categoryId) errors.categoryId = 'Select a category.'
  if (!values.authorId) errors.authorId = 'Select an author.'
  if (price === null || price < 0) errors.price = 'Enter a valid price.'
  if (stock === null || stock < 0 || !Number.isInteger(stock)) errors.stock = 'Stock must be a whole number ≥ 0.'

  return errors
}

// ---------- Thông tin bổ sung (dialog "Additional book details") ----------

/** Phần dữ liệu được chỉnh trong dialog chi tiết. */
export interface BookExtras {
  details: BookDetails
  lowStockThreshold: number
}

export type BookDetailsFormValues = {
  isbn: string
  publisher: string
  publishedAt: string
  pageCount: string
  language: string
  format: BookFormat
  salePrice: string
  lowStockThreshold: string
  description: string
}

export const DEFAULT_BOOK_EXTRAS: BookExtras = {
  details: {
    isbn: '',
    publisher: '',
    publishedAt: '',
    pageCount: null,
    language: 'English',
    format: 'paperback',
    salePrice: null,
    description: '',
  },
  lowStockThreshold: 10,
}

export function toDetailsFormValues({ details, lowStockThreshold }: BookExtras): BookDetailsFormValues {
  return {
    isbn: details.isbn,
    publisher: details.publisher,
    publishedAt: details.publishedAt,
    pageCount: details.pageCount === null ? '' : String(details.pageCount),
    language: details.language,
    format: details.format,
    salePrice: details.salePrice === null ? '' : details.salePrice.toFixed(2),
    lowStockThreshold: String(lowStockThreshold),
    description: details.description,
  }
}

export function fromDetailsFormValues(values: BookDetailsFormValues): BookExtras {
  return {
    details: {
      isbn: values.isbn.trim(),
      publisher: values.publisher.trim(),
      publishedAt: values.publishedAt,
      pageCount: parseNumber(values.pageCount),
      language: values.language,
      format: values.format,
      salePrice: parseNumber(values.salePrice),
      description: values.description.trim(),
    },
    lowStockThreshold: parseNumber(values.lowStockThreshold) ?? DEFAULT_BOOK_EXTRAS.lowStockThreshold,
  }
}

// ---------- Gộp lại thành dữ liệu gửi API ----------

export function toBookInput(values: BookFormValues, extras: BookExtras, coverUrl: string | null): BookInput {
  return {
    id: values.sku.trim(),
    title: values.title.trim(),
    categoryId: values.categoryId,
    authorId: values.authorId,
    price: Number(values.price),
    stock: Number(values.stock),
    status: values.status,
    coverUrl,
    ...extras,
  }
}
