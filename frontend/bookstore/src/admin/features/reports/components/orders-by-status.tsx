import type { ReactNode } from 'react'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { FULFILLMENT_STATUS } from '@/admin/features/orders/constants'
import type { FulfillmentStatus } from '@/admin/features/orders/types'
import { formatNumber } from '@/admin/lib/format'
import type { OrderStatusCounts } from '../types'

/**
 * Thanh ngang cho số đơn theo trạng thái. Một chuỗi số liệu nên chỉ một màu; mỗi dòng ghi sẵn tên và số
 * (không phụ thuộc màu hay rê chuột). Thứ tự theo vòng đời đơn, không đổi theo số lượng.
 */
export function OrdersByStatus({ counts, action }: { counts: OrderStatusCounts; action?: ReactNode }) {
  const statuses = Object.keys(FULFILLMENT_STATUS) as FulfillmentStatus[]
  const total = statuses.reduce((sum, status) => sum + counts[status], 0)
  const max = Math.max(1, ...statuses.map((status) => counts[status]))

  return (
    <Card>
      <CardHeader
        title={<span className="text-sm">Orders by status</span>}
        description={`${formatNumber(total)} orders placed in the selected period, by their status now`}
        aside={action}
      />
      <CardBody>
        <ul aria-label="Orders by status" className="space-y-0.5">
          {statuses.map((status) => {
            const count = counts[status]
            const share = total > 0 ? Math.round((count / total) * 100) : 0
            return (
              <li
                key={status}
                className="grid grid-cols-[9.5rem_minmax(0,1fr)_6rem] items-center gap-3 rounded px-1 py-1.5 hover:bg-surface-muted"
              >
                <span className="text-xs text-ink-soft">{FULFILLMENT_STATUS[status].label}</span>
                <span aria-hidden className="border-l border-line">
                  {count > 0 && (
                    <span
                      className="block h-3 min-w-1 rounded-r"
                      style={{ width: `${(count / max) * 100}%`, backgroundColor: 'var(--color-accent)' }}
                    />
                  )}
                </span>
                <span className="text-right text-[13px] tabular-nums">
                  {formatNumber(count)} <span className="text-xs text-ink-muted">({share}%)</span>
                </span>
              </li>
            )
          })}
        </ul>
      </CardBody>
    </Card>
  )
}
