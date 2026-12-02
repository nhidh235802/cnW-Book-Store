export interface SearchHit {
  id: string
  /** Đường dẫn trang chỉnh sửa / chi tiết */
  to: string
  title: string
  detail: string
  /** Thông tin ngắn bên phải (tồn kho, trạng thái) */
  note: string
}

export interface SearchGroup {
  label: 'Books' | 'Orders' | 'Customers'
  hits: SearchHit[]
}
