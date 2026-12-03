import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { REVIEW_STATUS } from './constants'
import type { ReviewStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/reviews`. */
export const REVIEW_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'rating_desc', label: 'Highest rating' },
  { value: 'rating_asc', label: 'Lowest rating' },
]

export const REVIEW_TABS: readonly { value: ReviewStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['pending', 'approved', 'rejected'] as const).map((value) => ({ value, label: REVIEW_STATUS[value].label })),
]

export const RATING_OPTIONS: readonly Option[] = [
  { value: '', label: 'All ratings' },
  ...[5, 4, 3, 2, 1].map((stars) => ({ value: String(stars), label: `${stars} star${stars > 1 ? 's' : ''}` })),
]

export const REVIEW_LIST: ListSpec = {
  tabs: REVIEW_TABS.map((tab) => tab.value),
  filters: ['rating'],
  sorts: REVIEW_SORTS.map((option) => option.value),
}
