import { paths } from '@/admin/app/paths'
import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type {
  AdjustmentType,
  InventoryRow,
  InventoryStats,
  MovementType,
  StockBook,
  StockBookDetail,
  StockImport,
  StockImportInput,
  StockImportRow,
  StockMovement,
} from './types'

/** Số gợi ý trong ô chọn sách của phiếu nhập. */
const SEARCH_LIMIT = 8

interface Brief {
  id: string
  name: string
}

interface InventoryRowDto {
  bookId: string
  title: string
  stock: number
  authors: Brief[]
  categories: Brief[]
  lowStockThreshold: number
  updatedAt: string
}

interface InventoryStatsDto {
  totalBooks: number
  lowStock: number
  outOfStock: number
}

interface BookStockDto {
  bookId: string
  title: string
  stock: number
  authors: Brief[]
  deleted: boolean
}

interface MovementDto {
  id: string
  type: MovementType
  quantity: number
  stockAfter: number
  refType: 'order' | 'import' | 'return' | 'manual' | null
  refId: string | null
  refLabel: string | null
  note: string | null
  createdByName: string | null
  createdAt: string
}

const names = (items: Brief[]) => items.map((item) => item.name).join(', ') || '—'

function toRow(dto: InventoryRowDto): InventoryRow {
  return {
    id: dto.bookId,
    title: dto.title,
    authorName: names(dto.authors),
    categoryName: names(dto.categories),
    stock: dto.stock,
    lowStockThreshold: dto.lowStockThreshold,
    updatedAt: dto.updatedAt,
  }
}

function toReference({ refType, refId, refLabel }: MovementDto): StockMovement['reference'] {
  if (!refId) return null
  if (refType === 'order') return { label: refLabel ?? 'Order', to: paths.order(refId) }
  if (refType === 'return') return { label: refLabel ? `Return ${refLabel}` : 'Return', to: paths.returnRequest(refId) }
  if (refType === 'import') return { label: refLabel ?? 'Stock import', to: paths.inventoryImport(refId) }
  return null
}

export const inventoryApi = {
  /** Một trang tồn kho: backend tìm kiếm (tên, tác giả), lọc, sắp xếp và phân trang. */
  async page(state: ListState) {
    const { data, meta } = await http.getPage<InventoryRowDto>('/admin/inventory', {
      ...pagingQuery(state),
      sort: state.sort,
      stockState: state.tab === 'all' ? undefined : state.tab,
      categoryId: state.filters.categoryId,
    })
    return { data: data.map(toRow), meta }
  },

  async stats(): Promise<InventoryStats> {
    const stats = await http.get<InventoryStatsDto>('/admin/inventory/stats')
    return { all: stats.totalBooks, low: stats.lowStock, out: stats.outOfStock }
  },

  /** `reason` được ghi vào lịch sử kho. */
  adjust: (bookId: string, type: AdjustmentType, quantity: number, reason: string) =>
    http.post(`/admin/inventory/${bookId}/adjustments`, { type, quantity, note: reason }),

  /** Vài cuốn khớp từ khóa (tên, tác giả) cho ô chọn sách của phiếu nhập. */
  async search(q: string): Promise<StockBook[]> {
    const { data } = await http.getPage<InventoryRowDto>('/admin/inventory', {
      q,
      limit: SEARCH_LIMIT,
      sort: 'title_asc',
    })
    return data.map(toRow)
  },

  async book(bookId: string): Promise<StockBookDetail> {
    const dto = await http.get<BookStockDto>(`/admin/inventory/${encodeURIComponent(bookId)}`)
    return {
      id: dto.bookId,
      title: dto.title,
      authorName: names(dto.authors),
      stock: dto.stock,
      deleted: dto.deleted,
    }
  },

  /** Lịch sử kho của một cuốn, mới nhất trước. */
  async movements(bookId: string, page: number, limit: number) {
    const { data, meta } = await http.getPage<MovementDto>(
      `/admin/inventory/${encodeURIComponent(bookId)}/movements`,
      { page, limit },
    )
    const rows: StockMovement[] = data.map((dto) => ({
      id: dto.id,
      type: dto.type,
      quantity: dto.quantity,
      stockAfter: dto.stockAfter,
      reference: toReference(dto),
      note: dto.note,
      createdByName: dto.createdByName,
      createdAt: dto.createdAt,
    }))
    return { data: rows, meta }
  },

  /** Một trang phiếu nhập: backend tìm theo nhà cung cấp/ghi chú, sắp xếp và phân trang. */
  imports: (state: ListState) =>
    http.getPage<StockImportRow>('/admin/inventory/imports', { ...pagingQuery(state), sort: state.sort }),

  importDetail: (id: string) => http.get<StockImport>(`/admin/inventory/imports/${encodeURIComponent(id)}`),

  /** Cộng tồn cho mọi dòng; phiếu đã tạo không sửa/xóa được. */
  createImport: ({ supplierName, note, items }: StockImportInput) =>
    http.post<StockImport>('/admin/inventory/imports', {
      supplierName: supplierName.trim() || undefined,
      note: note.trim() || undefined,
      items,
    }),
}
