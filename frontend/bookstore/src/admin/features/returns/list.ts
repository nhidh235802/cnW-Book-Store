import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { RETURN_STATUS } from './constants'
import type { ReturnStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/return-requests`. */
export const RETURN_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
]

export const RETURN_TABS: readonly { value: ReturnStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['requested', 'approved', 'completed', 'rejected'] as const).map((value) => ({
    value,
    label: RETURN_STATUS[value].label,
  })),
]

export const RETURN_LIST: ListSpec = {
  tabs: RETURN_TABS.map((tab) => tab.value),
  sorts: RETURN_SORTS.map((option) => option.value),
}
