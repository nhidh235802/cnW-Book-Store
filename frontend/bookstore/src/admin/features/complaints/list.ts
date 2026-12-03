import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { COMPLAINT_STATUS, COMPLAINT_TYPE_LABELS } from './constants'
import type { ComplaintStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/complaints`. */
export const COMPLAINT_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
]

export const COMPLAINT_TABS: readonly { value: ComplaintStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['new', 'in_progress', 'resolved', 'rejected'] as const).map((value) => ({
    value,
    label: COMPLAINT_STATUS[value].label,
  })),
]

export const COMPLAINT_TYPE_OPTIONS: readonly Option[] = [
  { value: '', label: 'All types' },
  ...Object.entries(COMPLAINT_TYPE_LABELS).map(([value, label]) => ({ value, label })),
]

export const COMPLAINT_LIST: ListSpec = {
  tabs: COMPLAINT_TABS.map((tab) => tab.value),
  filters: ['type'],
  sorts: COMPLAINT_SORTS.map((option) => option.value),
}
