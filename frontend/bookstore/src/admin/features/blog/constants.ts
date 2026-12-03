import type { StatusConfig } from '@/admin/lib/status'
import type { PostStatus } from './types'

export const POST_STATUS: StatusConfig<PostStatus> = {
  draft: { label: 'Draft', tone: 'warning' },
  published: { label: 'Published', tone: 'success' },
  archived: { label: 'Archived', tone: 'neutral' },
}
