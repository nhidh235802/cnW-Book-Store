import type { StatusConfig } from '@/admin/lib/status'
import type { MessageStatus } from './types'

export const MESSAGE_STATUS: StatusConfig<MessageStatus> = {
  new: { label: 'New', tone: 'warning' },
  in_progress: { label: 'In progress', tone: 'neutral' },
  replied: { label: 'Replied', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
}
