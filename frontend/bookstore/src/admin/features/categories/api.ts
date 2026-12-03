import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import type { BulkDeleteResult } from '@/admin/components/list/use-bulk-delete'
import { http } from '@/admin/lib/http'
import type { CategoryInput, CategoryLookup, CategoryRow } from './types'

interface LookupsDto {
  categories: CategoryLookup[]
}

export const categoriesApi = {
  /** Một trang danh mục: backend tìm kiếm, lọc cấp, sắp xếp và phân trang. */
  page: (state: ListState) =>
    http.getPage<CategoryRow>('/admin/categories', {
      ...pagingQuery(state),
      level: state.filters.level === 'top' || state.filters.level === 'sub' ? state.filters.level : undefined,
      sort: state.sort,
    }),

  /** Toàn bộ danh mục (id, tên, cha) để chọn danh mục cha và biết danh mục nào đang có con. */
  async lookups(): Promise<CategoryLookup[]> {
    return (await http.get<LookupsDto>('/admin/lookups')).categories
  },

  create: (input: CategoryInput) => http.post('/admin/categories', input),

  update: (id: string, input: CategoryInput) => http.put(`/admin/categories/${id}`, input),

  /** 409 nếu còn sách hoặc danh mục con. */
  remove: (id: string) => http.delete(`/admin/categories/${id}`),

  /** 200 kể cả khi một số id lỗi — xem `failed`. */
  bulkRemove: (ids: string[]) => http.post<BulkDeleteResult>('/admin/categories/bulk-action', { action: 'delete', ids }),
}
