import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Post, PostCounts, PostInput } from './types'

interface PostStatsDto {
  total: number
  draft: number
  published: number
  archived: number
}

export const blogApi = {
  /** Một trang bài viết: backend tìm theo tiêu đề / slug, lọc, sắp xếp và phân trang. */
  page: (state: ListState) =>
    http.getPage<Post>('/admin/blog/posts', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
    }),

  async counts(): Promise<PostCounts> {
    const dto = await http.get<PostStatsDto>('/admin/blog/posts/stats')
    return { all: dto.total, draft: dto.draft, published: dto.published, archived: dto.archived }
  },

  get: (id: string) => http.get<Post>(`/admin/blog/posts/${id}`),

  /** 409 nếu slug đã có bài khác dùng. */
  create: (input: PostInput) => http.post('/admin/blog/posts', input),

  update: (id: string, input: PostInput) => http.patch(`/admin/blog/posts/${id}`, input),

  remove: (id: string) => http.delete(`/admin/blog/posts/${id}`),
}
