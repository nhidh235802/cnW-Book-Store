import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { InventoryRow, InventoryStats } from './types'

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

  /** Đặt lại số lượng tồn kho; `reason` được ghi vào lịch sử kho. */
  setStock: (bookId: string, quantity: number, reason: string) =>
    http.post(`/admin/inventory/${bookId}/adjustments`, { type: 'set', quantity, note: reason }),
}
