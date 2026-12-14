import type { ChartPoint } from '@/admin/components/charts/chart-math'
import { formatCompactCurrency } from '@/admin/components/charts/chart-math'
import { ChartLegend, TrendChart } from '@/admin/components/charts/trend-chart'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { formatCurrency } from '@/admin/lib/format'

const LEGEND = [
  { label: 'Revenue (₫)', color: 'var(--color-brand-600)' },
  { label: 'Order Volume', color: 'var(--color-neutral-bg)' },
]

/** Biểu đồ doanh thu (đường) + số đơn (cột) trên Dashboard. */
export function SalesOverviewCard({ points, periodName }: { points: readonly ChartPoint[]; periodName: string }) {
  return (
    <Card>
      <CardHeader
        className="flex-col sm:flex-row"
        title="Sales Overview"
        description="Revenue and order volume"
        aside={
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
            <ChartLegend items={LEGEND} />
            <span className="rounded bg-surface-muted px-2 py-1 text-xs font-medium text-ink">{periodName}</span>
          </div>
        }
      />
      <CardBody>
        <TrendChart
          points={points}
          showBars
          ariaLabel={`Revenue and order volume, ${periodName.toLowerCase()}`}
          formatAxis={formatCompactCurrency}
          renderTooltip={(point) => (
            <>
              <p className="font-semibold">
                {point.label}: {formatCurrency(point.value)}
              </p>
              <p className="text-ink-muted">Volume: {point.secondary} orders</p>
            </>
          )}
        />
      </CardBody>
    </Card>
  )
}
