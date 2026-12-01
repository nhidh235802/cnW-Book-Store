import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { Card, CardHeader } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { StatCard, StatGrid } from '@/admin/components/ui/stat-card'
import { Tabs } from '@/admin/components/ui/tabs'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { IntervalReport } from '../components/interval-report'
import type { reportsLoader } from '../loaders'
import type { BestSeller } from '../types'

const TABS = [
  { value: 'revenue', label: 'Revenue' },
  { value: 'orders', label: 'Orders' },
  { value: 'best-sellers', label: 'Best sellers' },
] as const

type ReportTab = (typeof TABS)[number]['value']

type RankedBestSeller = BestSeller & { rank: number }

const BEST_SELLER_COLUMNS: Column<RankedBestSeller>[] = [
  { key: 'rank', header: '#', className: 'w-12', render: (book) => book.rank },
  { key: 'book', header: 'Book', render: (book) => <span className="font-medium">{book.title}</span> },
  { key: 'units', header: 'Units sold', align: 'right', render: (book) => formatNumber(book.quantitySold) },
  { key: 'revenue', header: 'Revenue', align: 'right', render: (book) => formatCurrency(book.revenue) },
]

export function ReportsPage() {
  const { periodLabel, summary, intervals, bestSellers } = useLoaderData<typeof reportsLoader>()
  const [tab, setTab] = useState<ReportTab>('revenue')

  const rankedBestSellers: RankedBestSeller[] = bestSellers.map((book, index) => ({ ...book, rank: index + 1 }))

  return (
    <>
      <PageHeader
        title="Reports"
        actions={
          <div className="flex items-center gap-6 rounded-md border border-line bg-surface px-3 py-2 text-[13px]">
            <span className="text-xs text-ink-muted">Reporting period</span>
            <span className="font-medium">{periodLabel}</span>
          </div>
        }
      />

      <StatGrid columns={3}>
        <StatCard label="Total revenue" value={formatCurrency(summary.totalRevenue)} />
        <StatCard label="Total orders" value={formatNumber(summary.totalOrders)} />
        <StatCard label="Average order value" value={formatCurrency(summary.averageOrderValue)} />
      </StatGrid>

      <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />

      {tab === 'best-sellers' ? (
        <Card>
          <CardHeader title="Best sellers" description="Ranked by units sold in completed orders" />
          <DataTable
            columns={BEST_SELLER_COLUMNS}
            rows={rankedBestSellers}
            getRowKey={(book) => book.bookId}
            emptyMessage="No completed orders in this period."
          />
        </Card>
      ) : (
        <IntervalReport metric={tab} intervals={intervals} />
      )}
    </>
  )
}
