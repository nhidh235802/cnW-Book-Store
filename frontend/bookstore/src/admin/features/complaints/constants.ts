import type { StatusConfig } from '@/admin/lib/status'
import type { ComplaintStatus, ComplaintType } from './types'

export const COMPLAINT_STATUS: StatusConfig<ComplaintStatus> = {
  new: { label: 'New', tone: 'warning' },
  in_progress: { label: 'In progress', tone: 'neutral' },
  resolved: { label: 'Resolved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
}

export const COMPLAINT_TYPE_LABELS: Record<ComplaintType, string> = {
  order: 'Order',
  product: 'Product',
  payment: 'Payment',
  service: 'Service',
  other: 'Other',
}
