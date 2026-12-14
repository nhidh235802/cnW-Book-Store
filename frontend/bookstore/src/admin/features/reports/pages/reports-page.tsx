import { useState } from 'react'
import { useLoaderData, useNavigation } from 'react-router'
import { Card, CardHeader } from '@/admin/components/ui/card'
import { CellTitle, DataTable, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { StatCard, StatGrid } from '@/admin/components/ui/stat-card'
import { Tabs } from '@/admin/components/ui/tabs'
import { DISCOUNT_TYPE_OPTIONS } from '@/admin/features/promotions/constants'
import { cn } from '@/admin/lib/cn'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { ExportButton } from '../components/export-button'
import { IntervalReport } from '../components/interval-report'
import { OrdersByStatus } from '../components/orders-by-status'
import { RangeToolbar } from '../components/range-toolbar'
import type { reportsLoader } from '../loaders'
import { rangeLabel } from '../range'
import type { BestSeller, CouponUse } from '../types'

const TABS = [
  { value: 'revenue', label: 'Revenue' },
  { value: 'orders', label: 'Orders' },
  { value: 'best-sellers', label: 'Best sellers' },
  { value: 'coupons', label: 'Coupons' },
] as const

type ReportTab = (typeof TABS)[number]['value']

type RankedBestSeller = BestSeller & { rank: number }

const BEST_SELLER_COLUMNS: Column<RankedBestSeller>[] = [
  { key: 'rank', header: '#', className: 'w-12', render: (book) => book.rank },
  { key: 'book', header: 'Book', className: 'max-md:min-w-44', render: (book) => <span className="font-medium">{book.title}</span> },
  { key: 'units', header: 'Units sold', align: 'right', render: (book) => formatNumber(book.quantitySold) },
  { key: 'revenue', header: 'Revenue', align: 'right', render: (book) => formatCurrency(book.revenue) },
]

const COUPON_COLUMNS: Column<CouponUse>[] = [
  {
    key: 'coupon',
    header: 'Coupon',
    render: (coupon) => <CellTitle title={coupon.code} subtitle={coupon.description} />,
  },
  {
    key: 'type',
    header: 'Type',
    render: (coupon) => DISCOUNT_TYPE_OPTIONS.find((option) => option.value === coupon.discountType)?.label,
  },
  { key: 'used', header: 'Times used', align: 'right', render: (coupon) => formatNumber(coupon.usedCount) },
  {
    key: 'discount',
    header: 'Total discount',
    align: 'right',
    render: (coupon) => formatCurrency(coupon.totalDiscount),
  },
]

export function ReportsPage() {
  const { range, summary, intervals, statusCounts, bestSellers, coupons } = useLoaderData<typeof reportsLoader>()
  const [tab, setTab] = useState<ReportTab>('revenue')
  const loading = useNavigation().state === 'loading'

  const rankedBestSellers: RankedBestSeller[] = bestSellers.map((book, index) => ({ ...book, rank: index + 1 }))

  return (
    <>
      <PageHeader title="Reports" description={rangeLabel(range.from, range.to)} />
      <RangeToolbar range={range} />

      <div className={cn('transition-opacity', loading && 'opacity-60')}>
        <StatGrid>
          <StatCard label="Total revenue" value={formatCurrency(summary.totalRevenue)} />
          <StatCard label="Total orders" value={formatNumber(summary.totalOrders)} />
          <StatCard label="Completed orders" value={formatNumber(summary.completedOrders)} />
          <StatCard label="Average order value" value={formatCurrency(summary.averageOrderValue)} />
          <StatCard label="New customers" value={formatNumber(summary.newCustomers)} />
          <StatCard
            label="Bank orders cancelled"
            value={summary.bankingExpiredRate === null ? '—' : `${summary.bankingExpiredRate}%`}
            hint={summary.bankingExpiredRate === null ? 'No bank-transfer orders in this period' : undefined}
          />
          <StatCard
            label="Refunds awaiting bank details"
            value={formatCurrency(summary.pendingRefundAmount)}
            hint="As of now, not limited to the period"
          />
        </StatGrid>

        <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />

        {tab === 'revenue' && (
          <IntervalReport
            metric="revenue"
            groupBy={range.groupBy}
            intervals={intervals}
            action={<ExportButton report="revenue" range={range} />}
          />
        )}

        {tab === 'orders' && (
          <div className="space-y-5">
            <IntervalReport
              metric="orders"
              groupBy={range.groupBy}
              intervals={intervals}
              action={<ExportButton report="orders-over-time" range={range} />}
            />
            <OrdersByStatus
              counts={statusCounts}
              action={<ExportButton report="orders-by-status" range={range} />}
            />
          </div>
        )}

        {tab === 'best-sellers' && (
          <Card>
            <CardHeader
              title="Best sellers"
              description="Ranked by units sold in completed orders"
              aside={<ExportButton report="best-sellers" range={range} />}
            />
            <DataTable
              columns={BEST_SELLER_COLUMNS}
              rows={rankedBestSellers}
              getRowKey={(book) => book.bookId}
              emptyMessage="No completed orders in this period."
            />
          </Card>
        )}

        {tab === 'coupons' && (
          <Card>
            <CardHeader
              title="Coupons"
              description="Uses on orders placed in this period; uses given back by cancelled orders are not counted"
              aside={<ExportButton report="coupons" range={range} />}
            />
            <DataTable
              columns={COUPON_COLUMNS}
              rows={coupons}
              getRowKey={(coupon) => coupon.code}
              emptyMessage="No coupons were used in this period."
            />
          </Card>
        )}
      </div>
    </>
  )
}
