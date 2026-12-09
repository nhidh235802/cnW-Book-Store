import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/reviews`. */
export const REVIEW_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'rating_desc', label: 'Highest rating' },
  { value: 'rating_asc', label: 'Lowest rating' },
]

export const RATING_OPTIONS: readonly Option[] = [
  { value: '', label: 'All ratings' },
  ...[5, 4, 3, 2, 1].map((stars) => ({ value: String(stars), label: `${stars} star${stars > 1 ? 's' : ''}` })),
]

export const REVIEW_LIST: ListSpec = {
  filters: ['rating'],
  sorts: REVIEW_SORTS.map((option) => option.value),
}
