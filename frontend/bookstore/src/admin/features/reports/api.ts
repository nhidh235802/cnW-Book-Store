import { saveFile } from '@/admin/lib/download'
import { http, type Query } from '@/admin/lib/http'
import { buildIntervals, type ReportRange } from './range'
import type { BestSeller, CouponUse, ExportReport, OrderStatusCounts, ReportSummary } from './types'

interface RevenuePoint {
  period: string
  revenue: number
}

interface OrdersPoint {
  period: string
  orderCount: number
}

const BEST_SELLER_LIMIT = 20

/** Doanh thu (theo ngày hoàn tất) và số đơn (theo ngày tạo) là hai endpoint riêng; ghép theo khoảng. */
export async function salesIntervals(range: ReportRange, days = 1) {
  const query: Query = { from: range.from, to: range.to, groupBy: range.groupBy }
  const [revenue, orders] = await Promise.all([
    http.get<RevenuePoint[]>('/admin/reports/revenue', query),
    http.get<OrdersPoint[]>('/admin/reports/orders-over-time', query),
  ])
  return buildIntervals(range, revenue, orders, days)
}

export const reportsApi = {
  async getReport(range: ReportRange) {
    const dates = { from: range.from, to: range.to }
    const [summary, intervals, byStatus, bestSellers, coupons] = await Promise.all([
      http.get<ReportSummary>('/admin/reports/summary', dates),
      salesIntervals(range),
      http.get<{ counts: OrderStatusCounts }>('/admin/reports/orders-by-status', dates),
      http.get<BestSeller[]>('/admin/reports/best-sellers', { ...dates, limit: BEST_SELLER_LIMIT }),
      http.get<CouponUse[]>('/admin/reports/coupons', dates),
    ])
    return { range, summary, intervals, statusCounts: byStatus.counts, bestSellers, coupons }
  },

  /** Tải file CSV của backend; `limit` chỉ có nghĩa với best-sellers và khớp bảng đang hiện. */
  async exportCsv(report: ExportReport, { from, to, groupBy }: ReportRange) {
    const blob = await http.download('/admin/reports/export', {
      report,
      from,
      to,
      groupBy,
      limit: report === 'best-sellers' ? BEST_SELLER_LIMIT : undefined,
    })
    saveFile(blob, `${report}-${from}-${to}.csv`)
  },
}
