import type { ListSpec, Option } from '@/admin/components/list/server-list'

/** Giá trị `sort` gửi thẳng lên `GET /admin/audit-logs`. */
export const AUDIT_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'created_asc', label: 'Oldest first' },
]

/** `entity_type` mà backend ghi → tên hiển thị. */
export const ENTITY_LABELS: Record<string, string> = {
  author: 'Author',
  blog_post: 'Blog post',
  book: 'Book',
  category: 'Category',
  complaint: 'Complaint',
  contact_message: 'Message',
  coupon: 'Coupon',
  order: 'Order',
  publisher: 'Publisher',
  return_request: 'Return',
  review: 'Review',
  static_page: 'Static page',
  stock_import: 'Stock import',
  system_setting: 'Store settings',
  user: 'Account',
}

export const ENTITY_OPTIONS: readonly Option[] = [
  { value: '', label: 'Any record' },
  ...Object.entries(ENTITY_LABELS)
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label)),
]

/** Giá trị bộ lọc "date" trên URL → số ngày gần nhất. */
export const AUDIT_DATE_DAYS: Record<string, number | undefined> = { '1d': 1, '7d': 7, '30d': 30, '90d': 90 }

export const AUDIT_DATE_OPTIONS: readonly Option[] = [
  { value: '', label: 'Any date' },
  { value: '1d', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
]

export const AUDIT_LIST: ListSpec = {
  filters: ['entity', 'date'],
  sorts: AUDIT_SORTS.map((option) => option.value),
  pageSize: 20,
}

/** "coupon.bulk_delete" → "Coupon bulk delete" */
export function actionLabel(action: string): string {
  const words = action.replace(/[._]+/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
