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

/** Giá trị `sort` gửi thẳng lên `GET /admin/inventory/imports`. */
export const IMPORT_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
  { value: 'cost_desc', label: 'Cost: high to low' },
  { value: 'cost_asc', label: 'Cost: low to high' },
]

export const IMPORT_LIST: ListSpec = {
  sorts: IMPORT_SORTS.map((option) => option.value),
}

/** Lịch sử kho chỉ phân trang (backend luôn xếp mới nhất trước). */
export const MOVEMENT_LIST: ListSpec = {
  sorts: ['created_desc'],
}
