import type { ActiveStatus } from '@/lib/status'
import type { Order } from '@/features/orders/types'

export interface Customer {
  /** vd. "CUS-2026-001" */
  id: string
  name: string
  email: string
  phone: string | null
  /** ISO date "YYYY-MM-DD" */
  registeredAt: string
  status: ActiveStatus
}

/** Customer kèm số liệu tổng hợp từ đơn hàng. */
export interface CustomerRow extends Customer {
  orderCount: number
  totalSpent: number
  lastOrderAt: string | null
}

export interface CustomerDetail extends CustomerRow {
  orders: Order[]
}
