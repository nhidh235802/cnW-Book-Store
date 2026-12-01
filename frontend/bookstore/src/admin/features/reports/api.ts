import { addDays, formatAxisDate, formatDate, today } from '@/admin/lib/format'
import { http, type Query } from '@/admin/lib/http'
import type { BestSeller, ReportInterval } from './types'

interface RevenuePoint {
  period: string
  revenue: number
}

interface OrdersPoint {
  period: string
  orderCount: number
}

interface SummaryDto {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
}

/** Kỳ báo cáo mặc định: 30 ngày gần nhất, gồm cả hôm nay. */
export function last30Days() {
  const to = today()
  return { from: addDays(to, -29), to }
}

export const rangeLabel = (from: string, to: string) => `${formatAxisDate(from)} – ${formatDate(to)}`

/** Gộp số liệu theo ngày thành các khoảng `days` ngày liên tiếp; ngày không có đơn tính là 0. */
export async function dailyIntervals(from: string, to: string, days: number): Promise<ReportInterval[]> {
  const query: Query = { from, to, groupBy: 'day' }
  // Doanh thu theo ngày hoàn tất, số đơn theo ngày tạo – hai endpoint riêng của backend.
  const [revenue, orders] = await Promise.all([
    http.get<RevenuePoint[]>('/admin/reports/revenue', query),
    http.get<OrdersPoint[]>('/admin/reports/orders-over-time', query),
  ])

  const intervals: ReportInterval[] = []
  for (let start = from; start <= to; start = addDays(start, days)) {
    const lastDay = addDays(start, days - 1)
    const end = lastDay < to ? lastDay : to
    const inside = (point: { period: string }) => point.period >= start && point.period <= end
    intervals.push({
      label: `${formatAxisDate(start)} – ${formatAxisDate(end)}`,
      axisLabel: formatAxisDate(start),
      orders: orders.filter(inside).reduce((sum, point) => sum + point.orderCount, 0),
      revenue: revenue.filter(inside).reduce((sum, point) => sum + point.revenue, 0),
    })
  }
  return intervals
}

export const reportsApi = {
  async getReport() {
    const { from, to } = last30Days()
    const [summary, intervals, bestSellers] = await Promise.all([
      http.get<SummaryDto>('/admin/reports/summary', { from, to }),
      dailyIntervals(from, to, 7),
      http.get<BestSeller[]>('/admin/reports/best-sellers', { from, to, limit: 20 }),
    ])
    return { periodLabel: rangeLabel(from, to), summary, intervals, bestSellers }
  },
}

export type Report = Awaited<ReturnType<typeof reportsApi.getReport>>
