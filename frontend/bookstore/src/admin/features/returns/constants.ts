import type { StatusConfig } from '@/admin/lib/status'
import type { ReturnStatus } from './types'

export const RETURN_STATUS: StatusConfig<ReturnStatus> = {
  requested: { label: 'Requested', tone: 'warning' },
  approved: { label: 'Approved', tone: 'neutral' },
  completed: { label: 'Refunded', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
}
