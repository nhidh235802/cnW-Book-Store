import type { BookRow } from '@/admin/features/books/types'

export type LowStockBook = Pick<BookRow, 'id' | 'title' | 'stock' | 'lowStockThreshold'>
