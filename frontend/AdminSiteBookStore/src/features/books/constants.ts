import type { StatusConfig } from '@/lib/status'
import type { Book, BookFormat, PublicationStatus } from './types'

export const PUBLICATION_STATUS: StatusConfig<PublicationStatus> = {
  published: { label: 'Published', tone: 'success' },
  draft: { label: 'Draft', tone: 'neutral' },
}

export const BOOK_FORMAT_OPTIONS: { value: BookFormat; label: string }[] = [
  { value: 'paperback', label: 'Paperback' },
  { value: 'hardcover', label: 'Hardcover' },
  { value: 'ebook', label: 'E-book' },
]

export const LANGUAGE_OPTIONS = ['English', 'Vietnamese', 'French', 'German', 'Japanese'].map((language) => ({
  value: language,
  label: language,
}))

// ---- Mức tồn kho (dùng ở Books và Inventory) ----

export type StockLevel = 'in_stock' | 'low_stock' | 'out_of_stock'

export const STOCK_LEVEL: StatusConfig<StockLevel> = {
  in_stock: { label: 'In Stock', tone: 'success' },
  low_stock: { label: 'Low Stock', tone: 'warning' },
  out_of_stock: { label: 'Out of Stock', tone: 'danger' },
}

export function stockLevel(book: Pick<Book, 'stock' | 'lowStockThreshold'>): StockLevel {
  if (book.stock <= 0) return 'out_of_stock'
  if (book.stock <= book.lowStockThreshold) return 'low_stock'
  return 'in_stock'
}
