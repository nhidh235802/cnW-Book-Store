import type { Order } from '@/admin/features/orders/types'

export type CustomerStatus = 'active' | 'unverified' | 'locked'

export interface Customer {
  id: string
  name: string
  email: string
  phone: string | null
  registeredAt: string
  status: CustomerStatus
}

/** Số liệu mua hàng; totalSpent chỉ tính đơn đã hoàn tất. */
export interface CustomerRow extends Customer {
  orderCount: number
  completedCount: number
  totalSpent: number
  lastOrderAt: string | null
}

export interface CustomerDetail extends CustomerRow {
  orders: Order[]
}
