import { formatCompactCurrency } from '@/admin/components/charts/chart-math'
import { ChartLegend, TrendChart } from '@/admin/components/charts/trend-chart'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import type { ReportInterval } from '../types'

/** Chỉ số được vẽ trên biểu đồ: doanh thu hoặc số đơn. */
export type ReportMetric = 'revenue' | 'orders'

const METRIC = {
  revenue: {
    title: 'Revenue Over Time',
    legend: 'Revenue (₫)',
    formatAxis: formatCompactCurrency,
    formatValue: formatCurrency,
  },
  orders: {
    title: 'Orders Over Time',
    legend: 'Orders',
    formatAxis: formatNumber,
    formatValue: (value: number) => `${formatNumber(value)} orders`,
  },
} as const

interface IntervalReportProps {
  metric: ReportMetric
  intervals: readonly ReportInterval[]
}

/** Biểu đồ theo tuần + bảng "breakdown" bên cạnh (tab Revenue và Orders). */
export function IntervalReport({ metric, intervals }: IntervalReportProps) {
  const config = METRIC[metric]
  const points = intervals.map((interval) => ({ label: interval.axisLabel, value: interval[metric] }))
  const totals = intervals.reduce(
    (sum, interval) => ({ orders: sum.orders + interval.orders, revenue: sum.revenue + interval.revenue }),
    { orders: 0, revenue: 0 },
  )

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader
          title={<span className="text-sm">{config.title}</span>}
          description="Weekly intervals across the selected period"
          aside={<ChartLegend items={[{ label: config.legend, color: 'var(--color-accent)' }]} />}
        />
        <CardBody className="pt-6">
          <TrendChart
            variant="accent"
            points={points}
            ariaLabel={config.title}
            formatAxis={config.formatAxis}
            renderTooltip={(point) => (
              <p className="font-semibold">
                {point.label}: {config.formatValue(point.value)}
              </p>
            )}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Revenue breakdown" description="Orders placed and revenue from completed orders" />
        <CardBody>
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-muted text-xs text-ink-muted">
              <tr>
                <th className="px-3 py-3 font-medium">Period</th>
                <th className="px-3 py-3 font-medium">Orders</th>
                <th className="px-3 py-3 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {intervals.map((interval) => (
                <tr key={interval.label} className="border-b border-line">
                  <td className="px-3 py-3.5 text-xs">{interval.label}</td>
                  <td className="px-3 py-3.5">{formatNumber(interval.orders)}</td>
                  <td className="px-3 py-3.5 text-right">{formatCurrency(interval.revenue)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-medium">
              <tr>
                <td className="px-3 py-3.5">Total</td>
                <td className="px-3 py-3.5">{formatNumber(totals.orders)}</td>
                <td className="px-3 py-3.5 text-right">{formatCurrency(totals.revenue)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="mt-1 text-xs text-ink-muted">Currency: VND · Revenue counts completed orders only</p>
        </CardBody>
      </Card>
    </div>
  )
}
