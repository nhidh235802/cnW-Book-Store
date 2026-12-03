import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/categories`. */
export const CATEGORY_SORTS: readonly Option[] = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'order_asc', label: 'Shop order' },
  { value: 'books_desc', label: 'Most books' },
  { value: 'books_asc', label: 'Fewest books' },
]

export const CATEGORY_LEVELS: readonly Option[] = [
  { value: '', label: 'All levels' },
  { value: 'top', label: 'Top level' },
  { value: 'sub', label: 'Subcategories' },
]

export const CATEGORY_LIST: ListSpec = {
  filters: ['level'],
  sorts: CATEGORY_SORTS.map((option) => option.value),
}
