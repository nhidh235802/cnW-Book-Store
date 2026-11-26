import type { StatusConfig } from '@/lib/status'
import type { ReviewStatus } from './types'

export const REVIEW_STATUS: StatusConfig<ReviewStatus> = {
  pending: { label: 'Pending', tone: 'warning' },
  published: { label: 'Published', tone: 'success' },
  hidden: { label: 'Hidden', tone: 'neutral' },
}
