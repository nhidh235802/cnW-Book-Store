import type { ActiveStatus } from '@/lib/status'

export interface Category {
  id: string
  name: string
  slug: string
  description: string
  status: ActiveStatus
  /** ISO date "YYYY-MM-DD" */
  updatedAt: string
}

/** Category kèm số sách – được tính từ danh sách sách. */
export interface CategoryRow extends Category {
  bookCount: number
}

/** Dữ liệu form tạo/sửa category. */
export type CategoryInput = Pick<Category, 'name' | 'slug' | 'description' | 'status'>
