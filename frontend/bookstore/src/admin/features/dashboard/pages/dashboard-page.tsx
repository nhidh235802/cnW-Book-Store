import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ButtonLink } from '@/admin/components/ui/button'
import { Card, CardHeader } from '@/admin/components/ui/card'
import { DataTable } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { StatCard, StatGrid } from '@/admin/components/ui/stat-card'
import { Tabs } from '@/admin/components/ui/tabs'
import { pickOrderColumns } from '@/admin/features/orders/components/order-columns'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { ProductInsights } from '../components/product-insights'
import { SalesOverviewCard } from '../components/sales-overview-card'
import type { dashboardLoader } from '../loaders'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'products', label: 'Product insights' },
] as const

type DashboardTab = (typeof TABS)[number]['value']

const RECENT_ORDER_COLUMNS = pickOrderColumns(['id', 'customerName', 'date', 'total', 'payment', 'status', 'actions'])

/** null = kỳ trước bằng 0 nên không có gì để so sánh. */
function changeHint(changePct: number | null): string | undefined {
  return changePct === null ? undefined : `${changePct > 0 ? '+' : ''}${changePct}% vs previous period`
}

export function DashboardPage() {
  const { periodLabel, stats, sales, recentOrders, topBooks, lowStockBooks } = useLoaderData<typeof dashboardLoader>()
  const [tab, setTab] = useState<DashboardTab>('overview')

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <div className="flex items-center gap-10 rounded-md border border-line bg-surface px-3 py-2 text-[13px]">
            <span>{periodLabel}</span>
            <span className="text-ink-muted">Last 30 days</span>
          </div>
        }
      />

      <StatGrid>
        <StatCard
          label="Revenue"
          value={formatCurrency(stats.revenue.value)}
          hint={changeHint(stats.revenue.changePct)}
        />
        <StatCard label="Orders" value={formatNumber(stats.orders.value)} hint={changeHint(stats.orders.changePct)} />
        <StatCard
          label="Books sold"
          value={formatNumber(stats.booksSold.value)}
          hint={changeHint(stats.booksSold.changePct)}
        />
        <StatCard
          label="New customers"
          value={formatNumber(stats.newCustomers.value)}
          hint={changeHint(stats.newCustomers.changePct)}
        />
      </StatGrid>

      <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />

      {tab === 'overview' ? (
        <div className="space-y-5">
          <SalesOverviewCard points={sales} />
          <Card>
            <CardHeader
              title="Recent orders"
              aside={
                <ButtonLink to={paths.orders} variant="ghost" size="sm">
                  View all orders →
                </ButtonLink>
              }
            />
            <DataTable columns={RECENT_ORDER_COLUMNS} rows={recentOrders} getRowKey={(order) => order.id} />
          </Card>
        </div>
      ) : (
        <ProductInsights topBooks={topBooks} lowStockBooks={lowStockBooks} />
      )}
    </>
  )
}
