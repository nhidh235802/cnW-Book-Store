import type { StatusConfig } from '@/lib/status'
import type { FulfillmentStatus, Order, PaymentStatus } from './types'

export const FULFILLMENT_STATUS: StatusConfig<FulfillmentStatus> = {
  pending: { label: 'Pending', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  processing: { label: 'Processing', tone: 'warning' },
  shipped: { label: 'Shipped', tone: 'neutral' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
}

export const PAYMENT_STATUS: StatusConfig<PaymentStatus> = {
  paid: { label: 'Paid', tone: 'success' },
  pending: { label: 'Pending', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}

/** Tổng số cuốn trong đơn. */
export function orderItemCount(order: Pick<Order, 'items'>): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0)
}

/** Tổng tiền đơn hàng. */
export function orderTotal(order: Pick<Order, 'items'>): number {
  return order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
}
