export interface Category {
  id: string
  name: string
  slug: string
  /** null = danh mục gốc (backend cho tối đa 2 cấp) */
  parentId: string | null
  updatedAt: string
}

export interface CategoryRow extends Category {
  parentName: string | null
  /** Số sách gắn trực tiếp, không tính danh mục con. */
  bookCount: number
}

/** Dữ liệu form tạo/sửa category. */
export type CategoryInput = Pick<Category, 'name' | 'slug' | 'parentId'>
