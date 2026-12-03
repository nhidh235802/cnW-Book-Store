import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { CUSTOMER_STATUS } from './constants'
import type { CustomerStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/customers`. */
export const CUSTOMER_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Recently registered' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'spent_desc', label: 'Top spenders' },
  { value: 'orders_desc', label: 'Most orders' },
]

export const CUSTOMER_TABS: readonly { value: CustomerStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All customers' },
  ...(['active', 'unverified', 'locked'] as const).map((value) => ({ value, label: CUSTOMER_STATUS[value].label })),
]

export const CUSTOMER_LIST: ListSpec = {
  tabs: CUSTOMER_TABS.map((tab) => tab.value),
  sorts: CUSTOMER_SORTS.map((option) => option.value),
}

/** Lịch sử đơn ở trang chi tiết khách: chỉ phân trang (backend luôn trả mới nhất trước). */
export const CUSTOMER_ORDER_LIST: ListSpec = {
  sorts: ['created_desc'],
  pageSize: 5,
}
