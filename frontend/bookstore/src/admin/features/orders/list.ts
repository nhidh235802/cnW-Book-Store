import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { FULFILLMENT_STATUS, PAYMENT_METHOD_LABELS } from './constants'
import type { FulfillmentStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/orders`. */
export const ORDER_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
  { value: 'total_desc', label: 'Highest total' },
]

/** Một tab cho mỗi trạng thái (theo thứ tự vòng đời trong FULFILLMENT_STATUS), thêm "All". */
export const ORDER_TABS: readonly { value: FulfillmentStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All orders' },
  ...(Object.keys(FULFILLMENT_STATUS) as FulfillmentStatus[]).map((value) => ({
    value,
    label: FULFILLMENT_STATUS[value].label,
  })),
]

export const ORDER_METHOD_OPTIONS: readonly Option[] = [
  { value: '', label: 'Any payment' },
  ...Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label })),
]

/** Giá trị bộ lọc "date" trên URL → số ngày gần nhất. */
export const ORDER_DATE_DAYS: Record<string, number | undefined> = { '7d': 7, '30d': 30, '90d': 90 }

export const ORDER_DATE_OPTIONS: readonly Option[] = [
  { value: '', label: 'Any date' },
  ...Object.entries(ORDER_DATE_DAYS).map(([value, days]) => ({ value, label: `Last ${days} days` })),
]

export const ORDER_LIST: ListSpec = {
  tabs: ORDER_TABS.map((tab) => tab.value),
  filters: ['method', 'date'],
  sorts: ORDER_SORTS.map((option) => option.value),
}
