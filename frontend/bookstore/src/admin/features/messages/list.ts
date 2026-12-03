import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { MESSAGE_STATUS } from './constants'
import type { MessageStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/contact-messages`. */
export const MESSAGE_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
]

export const MESSAGE_TABS: readonly { value: MessageStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['new', 'in_progress', 'replied', 'closed'] as const).map((value) => ({
    value,
    label: MESSAGE_STATUS[value].label,
  })),
]

export const MESSAGE_LIST: ListSpec = {
  tabs: MESSAGE_TABS.map((tab) => tab.value),
  sorts: MESSAGE_SORTS.map((option) => option.value),
}
