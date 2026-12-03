import type { StatusConfig } from '@/admin/lib/status'
import type { CustomerStatus } from './types'

/** Giới hạn cùng backend. */
export const CUSTOMER_LIMITS = { name: 100, phone: 15, reason: 500 } as const

export const CUSTOMER_STATUS: StatusConfig<CustomerStatus> = {
  active: { label: 'Active', tone: 'success' },
  unverified: { label: 'Unverified', tone: 'warning' },
  locked: { label: 'Locked', tone: 'danger' },
}
