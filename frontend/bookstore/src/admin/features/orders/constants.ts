import type { StatusConfig } from '@/admin/lib/status'
import type { AdminTargetStatus, FulfillmentStatus, PaymentMethod, PaymentStatus } from './types'

export const FULFILLMENT_STATUS: StatusConfig<FulfillmentStatus> = {
  pending_payment: { label: 'Awaiting payment', tone: 'warning' },
  pending_confirmation: { label: 'Awaiting confirmation', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  shipping: { label: 'Shipping', tone: 'neutral' },
  delivery_refused: { label: 'Delivery refused', tone: 'danger' },
  delivered: { label: 'Delivered', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  returned: { label: 'Returned', tone: 'neutral' },
}

export const PAYMENT_STATUS: StatusConfig<PaymentStatus> = {
  pending: { label: 'Pending', tone: 'warning' },
  success: { label: 'Paid', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  expired: { label: 'Expired', tone: 'neutral' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'Cash on delivery',
  banking: 'Bank transfer',
}

/** Bước tiếp theo admin được phép chuyển (khớp luồng trạng thái của backend). */
const NEXT_STATUSES: Partial<Record<FulfillmentStatus, AdminTargetStatus[]>> = {
  pending_confirmation: ['confirmed'],
  confirmed: ['shipping'],
  shipping: ['delivered', 'delivery_refused'],
  delivered: ['completed'],
}

export function nextStatuses(status: FulfillmentStatus): AdminTargetStatus[] {
  return NEXT_STATUSES[status] ?? []
}
