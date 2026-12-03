export interface Category {
  id: string
  name: string
  slug: string
  /** null = danh mục gốc (backend cho tối đa 2 cấp) */
  parentId: string | null
  /** Thứ tự trong shop, số nhỏ đứng trước. */
  sortOrder: number
  updatedAt: string
}

export interface CategoryRow extends Category {
  parentName: string | null
  /** Số sách gắn trực tiếp (không tính sách đã xóa và danh mục con). */
  bookCount: number
}

/** Dòng rút gọn từ `/admin/lookups`, dùng cho dropdown danh mục cha. */
export interface CategoryLookup {
  id: string
  name: string
  parentId: string | null
}

/** Dữ liệu form tạo/sửa category. Bỏ trống `slug` → backend tự sinh từ tên (hoặc giữ slug cũ khi sửa). */
export type CategoryInput = Pick<Category, 'name' | 'parentId' | 'sortOrder'> & { slug?: string }
