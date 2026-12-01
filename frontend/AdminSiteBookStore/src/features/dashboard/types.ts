import type { BookRow } from '@/features/books/types'

export type LowStockBook = Pick<BookRow, 'id' | 'title' | 'stock' | 'lowStockThreshold'>
