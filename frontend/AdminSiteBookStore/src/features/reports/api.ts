import { ordersApi } from '@/features/orders/api'
import { weeklyReportSeed } from '@/mocks/seed/analytics'
import { bestSellers } from './best-sellers'

export const reportsApi = {
  async getReport() {
    const orders = await ordersApi.list()
    const intervals = weeklyReportSeed
    const totalRevenue = intervals.reduce((sum, interval) => sum + interval.revenue, 0)
    const totalOrders = intervals.reduce((sum, interval) => sum + interval.orders, 0)

    return {
      periodLabel: 'Last 30 Days',
      summary: {
        totalRevenue,
        totalOrders,
        averageOrderValue: totalOrders ? totalRevenue / totalOrders : 0,
      },
      intervals,
      bestSellers: bestSellers(orders),
    }
  },
}

export type Report = Awaited<ReturnType<typeof reportsApi.getReport>>
