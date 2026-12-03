export interface Publisher {
  id: string
  name: string
  slug: string
  /** Số sách chưa xóa. */
  bookCount: number
  updatedAt: string
}

/** Bỏ trống `slug` → backend tự sinh từ tên (hoặc giữ slug cũ khi sửa). */
export interface PublisherInput {
  name: string
  slug?: string
}
