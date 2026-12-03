import { http } from '@/admin/lib/http'
import { ordersApi } from '@/admin/features/orders/api'
import { salesIntervals } from '@/admin/features/reports/api'
import { lastDays, rangeLabel } from '@/admin/features/reports/range'
import type { BestSeller } from '@/admin/features/reports/types'
import { DASHBOARD_PERIODS, type DashboardPeriod } from './periods'
import type { LowStockBook } from './types'

interface Kpi {
  value: number
  /** % so với kỳ trước; null nếu kỳ trước bằng 0 */
  changePct: number | null
}

interface SummaryDto {
  revenue: Kpi
  orders: Kpi
  newCustomers: Kpi
  booksSold: Kpi
}

interface LowStockDto {
  bookId: string
  title: string
  stock: number
  threshold: number
}

export const dashboardApi = {
  async getOverview(period: DashboardPeriod) {
    const { from, to } = lastDays(period)
    const { groupBy, days } = DASHBOARD_PERIODS[period]
    const [stats, intervals, recentOrders, topBooks, lowStock] = await Promise.all([
      http.get<SummaryDto>('/admin/dashboard/summary', { from, to }),
      salesIntervals({ from, to, groupBy }, days),
      ordersApi.recent(5),
      http.get<BestSeller[]>('/admin/dashboard/top-selling', { from, to, limit: 5 }),
      http.get<LowStockDto[]>('/admin/dashboard/low-stock', { limit: 20 }),
    ])

    return {
      period,
      periodLabel: rangeLabel(from, to),
      stats,
      sales: intervals.map((interval) => ({
        label: interval.axisLabel,
        value: interval.revenue,
        secondary: interval.orders,
      })),
      recentOrders,
      topBooks,
      lowStockBooks: lowStock.map((book): LowStockBook => ({
        id: book.bookId,
        title: book.title,
        stock: book.stock,
        lowStockThreshold: book.threshold,
      })),
    }
  },
}

export type DashboardOverview = Awaited<ReturnType<typeof dashboardApi.getOverview>>
