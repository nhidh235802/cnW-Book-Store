import { booksApi } from '@/features/books/api'
import { stockLevel } from '@/features/books/constants'
import { bestSellers } from '@/features/reports/best-sellers'
import { ordersApi } from '@/features/orders/api'
import { dailySalesSeed, dashboardStatsSeed } from '@/mocks/seed/analytics'

export const dashboardApi = {
  async getOverview() {
    const [orders, books] = await Promise.all([ordersApi.list(), booksApi.list()])

    return {
      stats: dashboardStatsSeed,
      sales: dailySalesSeed,
      recentOrders: [...orders].sort((a, b) => b.placedAt.localeCompare(a.placedAt)).slice(0, 5),
      topBooks: bestSellers(orders).slice(0, 5),
      lowStockBooks: books.filter((book) => stockLevel(book) !== 'in_stock'),
    }
  },
}

export type DashboardOverview = Awaited<ReturnType<typeof dashboardApi.getOverview>>
