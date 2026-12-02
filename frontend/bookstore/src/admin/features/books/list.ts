import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/books`. */
export const BOOK_SORTS: readonly Option[] = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'title_asc', label: 'Title A–Z' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'stock_asc', label: 'Stock: low to high' },
  { value: 'sold_desc', label: 'Best selling' },
]

export const BOOK_STATUS_OPTIONS: readonly Option[] = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'On sale' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'discontinued', label: 'Discontinued' },
]

export const BOOK_STOCK_OPTIONS: readonly Option[] = [
  { value: '', label: 'Any stock' },
  { value: 'in', label: 'In stock' },
  { value: 'out', label: 'Out of stock' },
]

export const BOOK_LIST: ListSpec = {
  filters: ['status', 'categoryId', 'authorId', 'stock'],
  sorts: BOOK_SORTS.map((option) => option.value),
}
