import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/inventory`. */
export const INVENTORY_SORTS: readonly Option[] = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'stock_asc', label: 'Stock: low to high' },
  { value: 'stock_desc', label: 'Stock: high to low' },
  { value: 'title_asc', label: 'Title A–Z' },
]

export const INVENTORY_TABS = [
  { value: 'all', label: 'All' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
] as const

export const INVENTORY_LIST: ListSpec = {
  tabs: INVENTORY_TABS.map((tab) => tab.value),
  filters: ['categoryId'],
  sorts: INVENTORY_SORTS.map((option) => option.value),
}
