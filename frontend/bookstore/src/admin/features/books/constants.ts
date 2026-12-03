import type { StatusConfig } from '@/admin/lib/status'
import type { BookRow, PublicationStatus } from './types'

export const PUBLICATION_STATUS: StatusConfig<PublicationStatus> = {
  active: { label: 'On sale', tone: 'success' },
  hidden: { label: 'Hidden', tone: 'neutral' },
  discontinued: { label: 'Discontinued', tone: 'danger' },
}

const LANGUAGES = [
  { value: 'vi', label: 'Vietnamese' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'ja', label: 'Japanese' },
]

/** Luôn kèm giá trị đang lưu, để mở form không làm đổi ngôn ngữ ngoài danh sách. */
export function languageOptions(current: string) {
  const known = LANGUAGES.some((language) => language.value === current)
  return known ? LANGUAGES : [...LANGUAGES, { value: current, label: current }]
}

// ---- Mức tồn kho (dùng ở Books, Inventory và Dashboard) ----

export type StockLevel = 'in_stock' | 'low_stock' | 'out_of_stock'

export const STOCK_LEVEL: StatusConfig<StockLevel> = {
  in_stock: { label: 'In Stock', tone: 'success' },
  low_stock: { label: 'Low Stock', tone: 'warning' },
  out_of_stock: { label: 'Out of Stock', tone: 'danger' },
}

export function stockLevel(book: Pick<BookRow, 'stock' | 'lowStockThreshold'>): StockLevel {
  if (book.stock <= 0) return 'out_of_stock'
  if (book.stock <= book.lowStockThreshold) return 'low_stock'
  return 'in_stock'
}
