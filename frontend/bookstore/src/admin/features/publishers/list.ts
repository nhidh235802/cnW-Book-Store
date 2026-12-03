import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/publishers`. */
export const PUBLISHER_SORTS: readonly Option[] = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'books_desc', label: 'Most books' },
]

export const PUBLISHER_LIST: ListSpec = {
  sorts: PUBLISHER_SORTS.map((option) => option.value),
}
