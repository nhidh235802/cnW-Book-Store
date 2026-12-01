import { http } from '@/admin/lib/http'
import type { CategoryInput, CategoryRow } from './types'

export const categoriesApi = {
  list: () => http.all<CategoryRow>('/admin/categories'),

  create: (input: CategoryInput) => http.post('/admin/categories', input),

  /** Không gửi sortOrder → backend giữ nguyên thứ tự. */
  update: (id: string, input: CategoryInput) => http.put(`/admin/categories/${id}`, input),
}
