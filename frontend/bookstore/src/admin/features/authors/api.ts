import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import type { BulkDeleteResult } from '@/admin/components/list/use-bulk-delete'
import { http } from '@/admin/lib/http'
import type { AuthorInput, AuthorRow } from './types'

interface AuthorDto {
  id: string
  name: string
  bio: string | null
  avatarUrl: string | null
  bookCount: number
  updatedAt: string
}

function toRow({ bio, ...dto }: AuthorDto): AuthorRow {
  return { ...dto, biography: bio ?? '' }
}

/** PUT ghi đè cả bản ghi nên luôn gửi đủ. */
function toBody(input: AuthorInput) {
  return { name: input.name, bio: input.biography || null, avatarUrl: input.avatarUrl }
}

export const authorsApi = {
  /** Một trang tác giả: backend tìm kiếm, sắp xếp và phân trang. */
  async page(state: ListState) {
    const { data, meta } = await http.getPage<AuthorDto>('/admin/authors', {
      ...pagingQuery(state),
      sort: state.sort,
    })
    return { data: data.map(toRow), meta }
  },

  create: (input: AuthorInput) => http.post('/admin/authors', toBody(input)),

  update: (id: string, input: AuthorInput) => http.put(`/admin/authors/${id}`, toBody(input)),

  /** 409 nếu tác giả còn sách. */
  remove: (id: string) => http.delete(`/admin/authors/${id}`),

  /** 200 kể cả khi một số id lỗi — xem `failed`. */
  bulkRemove: (ids: string[]) => http.post<BulkDeleteResult>('/admin/authors/bulk-action', { action: 'delete', ids }),
}
