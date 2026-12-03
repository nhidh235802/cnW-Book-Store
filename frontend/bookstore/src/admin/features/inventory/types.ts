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

/** `increase`/`decrease`: cộng/trừ; `set`: đặt tồn về đúng số đã nhập. */
export type AdjustmentType = 'increase' | 'decrease' | 'set'

/** Một cuốn sách khi chọn vào phiếu nhập hoặc xem lịch sử kho. */
export interface StockBook {
  id: string
  title: string
  authorName: string
  stock: number
}

export interface StockBookDetail extends StockBook {
  /** Đã xóa mềm: chỉ còn xem được lịch sử. */
  deleted: boolean
}

export type MovementType = 'import' | 'sale' | 'cancel_release' | 'return' | 'refused_return' | 'adjustment'

export interface StockMovement {
  id: string
  type: MovementType
  /** Có dấu: âm là xuất kho. */
  quantity: number
  stockAfter: number
  /** Chứng từ sinh ra thay đổi (đơn, yêu cầu trả, phiếu nhập); null = chỉnh tay. */
  reference: { label: string; to: string } | null
  note: string | null
  createdByName: string | null
  createdAt: string
}

export interface StockImportRow {
  id: string
  supplierName: string | null
  note: string | null
  totalCost: number
  /** Số đầu sách (số dòng) trong phiếu. */
  itemCount: number
  createdByName: string | null
  createdAt: string
}

export interface StockImportLine {
  bookId: string
  title: string
  quantity: number
  unitCost: number
}

export interface StockImport extends StockImportRow {
  items: StockImportLine[]
}

export interface StockImportInput {
  supplierName: string
  note: string
  items: { bookId: string; quantity: number; unitCost: number }[]
}
