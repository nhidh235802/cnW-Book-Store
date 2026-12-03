export type PublicationStatus = 'active' | 'hidden' | 'discontinued'

/** Thông tin bổ sung – nhập trong dialog "Additional book details". */
export interface BookDetails {
  publisherId: string | null
  publishYear: number | null
  pageCount: number | null
  /** Mã ngôn ngữ, vd. "vi" */
  language: string
  salePrice: number | null
  description: string
}

/** Một dòng trong bảng Books. */
export interface BookRow {
  id: string
  slug: string
  title: string
  authorName: string
  categoryName: string
  price: number
  salePrice: number | null
  stock: number
  /** Ngưỡng chung của cửa hàng (Settings → Store): dưới hoặc bằng mức này là "Low stock". */
  lowStockThreshold: number
  status: PublicationStatus
  coverUrl: string | null
  updatedAt: string
}

/** Sách đầy đủ cho form chỉnh sửa. */
export interface Book {
  id: string
  title: string
  /** Thứ tự = thứ tự hiển thị; phần tử đầu là tác giả/danh mục chính. Tối đa 10 mỗi loại. */
  authorIds: string[]
  categoryIds: string[]
  price: number
  stock: number
  status: PublicationStatus
  coverUrl: string | null
  /** Ảnh phụ, đúng thứ tự hiển thị. */
  imageUrls: string[]
  details: BookDetails
}

/** Dữ liệu form tạo/sửa sách. `stock` chỉ có tác dụng khi tạo mới. */
export type BookInput = Omit<Book, 'id'>
