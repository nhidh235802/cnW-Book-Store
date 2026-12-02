import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { PROMOTION_STATUS } from './constants'
import type { PromotionStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/coupons`. */
export const PROMOTION_SORTS: readonly Option[] = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'starts_asc', label: 'Start date' },
  { value: 'code_asc', label: 'Code A–Z' },
  { value: 'used_desc', label: 'Most used' },
]

/** Tab = tham số `state` của backend. */
export const PROMOTION_TABS: readonly { value: PromotionStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['active', 'scheduled', 'expired', 'disabled'] as const).map((value) => ({
    value,
    label: PROMOTION_STATUS[value].label,
  })),
]

export const TYPE_FILTER_OPTIONS: readonly Option[] = [
  { value: '', label: 'All types' },
  { value: 'percent', label: 'Percentage' },
  { value: 'fixed', label: 'Fixed amount' },
]

export const PROMOTION_LIST: ListSpec = {
  tabs: PROMOTION_TABS.map((tab) => tab.value),
  filters: ['type'],
  sorts: PROMOTION_SORTS.map((option) => option.value),
}
