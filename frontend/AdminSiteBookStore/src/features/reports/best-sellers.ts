import type { Order } from '@/features/orders/types'

export interface BestSeller {
  bookId: string
  title: string
  author: string
  unitsSold: number
  revenue: number
}

/** Xếp hạng sách bán chạy từ danh sách đơn (bỏ qua đơn đã hủy). */
export function bestSellers(orders: readonly Order[]): BestSeller[] {
  const byBook = new Map<string, BestSeller>()

  for (const order of orders) {
    if (order.status === 'cancelled') continue
    for (const item of order.items) {
      const entry = byBook.get(item.bookId) ?? {
        bookId: item.bookId,
        title: item.title,
        author: item.author,
        unitsSold: 0,
        revenue: 0,
      }
      entry.unitsSold += item.quantity
      entry.revenue += item.unitPrice * item.quantity
      byBook.set(item.bookId, entry)
    }
  }

  return [...byBook.values()].sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
}
