export type CustomerStatus = 'active' | 'unverified' | 'locked'

export interface Customer {
  id: string
  name: string
  email: string
  phone: string | null
  avatarUrl: string | null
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

export interface CustomerInput {
  fullName: string
  /** null = xóa số điện thoại */
  phone: string | null
}

/** Số khách theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type CustomerCounts = Record<CustomerStatus | 'all', number>
