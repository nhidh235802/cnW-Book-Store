import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Publisher, PublisherInput } from './types'

export const publishersApi = {
  /** Một trang nhà xuất bản: backend tìm kiếm, sắp xếp và phân trang. */
  page: (state: ListState) =>
    http.getPage<Publisher>('/admin/publishers', { ...pagingQuery(state), sort: state.sort }),

  create: (input: PublisherInput) => http.post('/admin/publishers', input),

  update: (id: string, input: PublisherInput) => http.put(`/admin/publishers/${id}`, input),

  /** 409 nếu còn sách. */
  remove: (id: string) => http.delete(`/admin/publishers/${id}`),
}
