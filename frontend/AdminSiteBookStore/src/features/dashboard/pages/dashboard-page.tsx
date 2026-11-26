import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { paths } from '@/app/paths'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard, StatGrid } from '@/components/ui/stat-card'
import { Tabs } from '@/components/ui/tabs'
import { pickOrderColumns } from '@/features/orders/components/order-columns'
import { formatCurrency, formatNumber } from '@/lib/format'
import { ProductInsights } from '../components/product-insights'
import { SalesOverviewCard } from '../components/sales-overview-card'
import type { dashboardLoader } from '../loaders'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'products', label: 'Product insights' },
] as const

type DashboardTab = (typeof TABS)[number]['value']

const RECENT_ORDER_COLUMNS = pickOrderColumns(['id', 'customerName', 'date', 'total', 'payment', 'status', 'actions'])

export function DashboardPage() {
  const { stats, sales, recentOrders, topBooks, lowStockBooks } = useLoaderData<typeof dashboardLoader>()
  const [tab, setTab] = useState<DashboardTab>('overview')

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <div className="flex items-center gap-10 rounded-md border border-line bg-surface px-3 py-2 text-[13px]">
            <span>{stats.periodLabel}</span>
            <span className="text-ink-muted">Last 30 days</span>
          </div>
        }
      />

      <StatGrid>
        <StatCard
          label="Total revenue"
          value={formatCurrency(stats.totalRevenue)}
          hint={`+${stats.revenueChange}% vs previous period`}
        />
        <StatCard
          label="Total orders"
          value={formatNumber(stats.totalOrders)}
          hint={`+${stats.ordersChange}% vs previous period`}
        />
        <StatCard
          label="Total books"
          value={formatNumber(stats.totalBooks)}
          hint={`+${stats.booksAddedThisMonth} added this month`}
        />
        <StatCard
          label="Total customers"
          value={formatNumber(stats.totalCustomers)}
          hint={`+${stats.customersChange}% vs previous period`}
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
