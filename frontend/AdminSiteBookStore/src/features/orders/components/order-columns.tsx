import { paths } from '@/app/paths'
import { StatusBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { CellTitle, type Column } from '@/components/ui/data-table'
import { formatCurrency, formatDate } from '@/lib/format'
import { FULFILLMENT_STATUS, PAYMENT_STATUS, orderItemCount, orderTotal } from '../constants'
import type { Order } from '../types'

/**
 * Các cột bảng đơn hàng – tái sử dụng ở trang Orders, Dashboard (Recent orders)
 * và Customer detail (Order history). Mỗi nơi chọn cột cần dùng qua `pick`.
 */
const ORDER_COLUMNS = {
  id: { key: 'id', header: 'Order', render: (order) => <span className="font-medium">{order.id}</span> },
  customer: {
    key: 'customer',
    header: 'Customer',
    render: (order) => <CellTitle title={order.customerName} subtitle={order.customerEmail} />,
  },
  customerName: { key: 'customerName', header: 'Customer', render: (order) => order.customerName },
  date: { key: 'date', header: 'Date', render: (order) => formatDate(order.placedAt) },
  items: { key: 'items', header: 'Items', render: (order) => orderItemCount(order) },
  total: { key: 'total', header: 'Total', align: 'right', render: (order) => formatCurrency(orderTotal(order)) },
  payment: {
    key: 'payment',
    header: 'Payment',
    render: (order) => <StatusBadge status={order.paymentStatus} config={PAYMENT_STATUS} />,
  },
  status: {
    key: 'status',
    header: 'Status',
    render: (order) => <StatusBadge status={order.status} config={FULFILLMENT_STATUS} />,
  },
  actions: {
    key: 'actions',
    header: 'Actions',
    render: (order) => (
      <ButtonLink to={paths.order(order.id)} variant="subtle" size="sm">
        View details
      </ButtonLink>
    ),
  },
} satisfies Record<string, Column<Order>>

export type OrderColumnKey = keyof typeof ORDER_COLUMNS

export function pickOrderColumns(keys: readonly OrderColumnKey[]): Column<Order>[] {
  return keys.map((key) => ORDER_COLUMNS[key])
}
