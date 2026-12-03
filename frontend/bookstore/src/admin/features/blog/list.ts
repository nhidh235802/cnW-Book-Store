import type { ListSpec, Option } from '@/admin/components/list/server-list'
import { POST_STATUS } from './constants'
import type { PostStatus } from './types'

/** Giá trị `sort` gửi thẳng lên `GET /admin/blog/posts`. */
export const POST_SORTS: readonly Option[] = [
  { value: 'created_desc', label: 'Newest first' },
  { value: 'published_desc', label: 'Recently published' },
  { value: 'views_desc', label: 'Most read' },
  { value: 'title_asc', label: 'Title A–Z' },
]

export const POST_TABS: readonly { value: PostStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(['published', 'draft', 'archived'] as const).map((value) => ({ value, label: POST_STATUS[value].label })),
]

export const POST_LIST: ListSpec = {
  tabs: POST_TABS.map((tab) => tab.value),
  sorts: POST_SORTS.map((option) => option.value),
}
