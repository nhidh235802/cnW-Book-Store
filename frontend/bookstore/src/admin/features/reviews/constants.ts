import type { StatusConfig } from '@/admin/lib/status'
import type { ReviewStatus } from './types'

export const REVIEW_STATUS: StatusConfig<ReviewStatus> = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
}
