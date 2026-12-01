import type { StatusConfig } from '@/admin/lib/status'
import type { CustomerStatus } from './types'

export const CUSTOMER_STATUS: StatusConfig<CustomerStatus> = {
  active: { label: 'Active', tone: 'success' },
  unverified: { label: 'Unverified', tone: 'warning' },
  locked: { label: 'Locked', tone: 'danger' },
}
