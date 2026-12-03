/** Một loại việc đang chờ và màn hình (đã lọc sẵn) để xử lý. */
export interface PendingItem {
  label: string
  to: string
  count: number
}

export interface PendingWork {
  total: number
  items: PendingItem[]
}
