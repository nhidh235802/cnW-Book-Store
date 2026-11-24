/**
 * Số liệu tổng hợp – thực tế sẽ do backend tính (endpoint thống kê),
 * nên ở đây để dạng số cố định theo Figma.
 */
import type { ChartPoint } from '@/components/charts/chart-math'
import type { ReportInterval } from '@/features/reports/types'

export const dashboardStatsSeed = {
  periodLabel: 'Oct 1 – Oct 31, 2026',
  totalRevenue: 48250,
  revenueChange: 12.4,
  totalOrders: 1280,
  ordersChange: 8.2,
  totalBooks: 842,
  booksAddedThisMonth: 14,
  totalCustomers: 3450,
  customersChange: 9.5,
}

/** Doanh thu + số đơn mỗi 4 ngày trong 30 ngày gần nhất. */
export const dailySalesSeed: ChartPoint[] = [
  { label: 'Oct 02', value: 1100, secondary: 28 },
  { label: 'Oct 06', value: 1400, secondary: 32 },
  { label: 'Oct 10', value: 1700, secondary: 34 },
  { label: 'Oct 14', value: 2030, secondary: 50 },
  { label: 'Oct 18', value: 1970, secondary: 48 },
  { label: 'Oct 22', value: 2460, secondary: 55 },
  { label: 'Oct 26', value: 2780, secondary: 62 },
  { label: 'Oct 30', value: 2840, secondary: 68 },
]

export const weeklyReportSeed: ReportInterval[] = [
  { label: 'Sep 19–25, 2026', axisLabel: 'Sep 19', orders: 142, revenue: 4980 },
  { label: 'Sep 26–Oct 02, 2026', axisLabel: 'Sep 26', orders: 156, revenue: 5640 },
  { label: 'Oct 03–09, 2026', axisLabel: 'Oct 03', orders: 178, revenue: 6420 },
  { label: 'Oct 10–18, 2026', axisLabel: 'Oct 10', orders: 208, revenue: 7540 },
]
