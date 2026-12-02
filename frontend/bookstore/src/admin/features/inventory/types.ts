/** Một dòng trong bảng Inventory (từ `GET /admin/inventory`). */
export interface InventoryRow {
  id: string
  title: string
  authorName: string
  categoryName: string
  stock: number
  /** Ngưỡng chung của cửa hàng (Settings → Store). */
  lowStockThreshold: number
  updatedAt: string
}

/** Số đếm cho các tab (`GET /admin/inventory/stats`). `low` gồm cả sách đã hết hàng. */
export interface InventoryStats {
  all: number
  low: number
  out: number
}
