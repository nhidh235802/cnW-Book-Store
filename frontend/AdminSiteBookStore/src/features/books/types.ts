export type PublicationStatus = 'published' | 'draft'

export type BookFormat = 'paperback' | 'hardcover' | 'ebook'

/** Thông tin bổ sung – nhập trong dialog "Additional book details". */
export interface BookDetails {
  isbn: string
  publisher: string
  /** ISO date "YYYY-MM-DD" hoặc "" nếu chưa có */
  publishedAt: string
  pageCount: number | null
  language: string
  format: BookFormat
  salePrice: number | null
  description: string
}

export interface Book {
  /** Mã SKU, vd. "BK-001" – cũng là id. */
  id: string
  title: string
  authorId: string
  categoryId: string
  price: number
  stock: number
  /** Dưới hoặc bằng mức này thì coi là "Low stock". */
  lowStockThreshold: number
  status: PublicationStatus
  coverUrl: string | null
  details: BookDetails
  /** ISO date "YYYY-MM-DD" */
  updatedAt: string
}

/** Book đã kèm tên tác giả / danh mục để hiển thị trong bảng. */
export interface BookRow extends Book {
  authorName: string
  categoryName: string
}

/** Dữ liệu form tạo/sửa sách (id chính là SKU người dùng nhập). */
export type BookInput = Omit<Book, 'updatedAt'>
