import { useState } from 'react'
import { useLoaderData, useNavigation, useSearchParams } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ButtonLink } from '@/admin/components/ui/button'
import { Card, CardHeader } from '@/admin/components/ui/card'
import { DataTable } from '@/admin/components/ui/data-table'
import { Select } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { StatCard, StatGrid } from '@/admin/components/ui/stat-card'
import { Tabs } from '@/admin/components/ui/tabs'
import { pickOrderColumns } from '@/admin/features/orders/components/order-columns'
import { PRESET_DAYS, presetLabel } from '@/admin/features/reports/range'
import { cn } from '@/admin/lib/cn'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { ProductInsights } from '../components/product-insights'
import { SalesOverviewCard } from '../components/sales-overview-card'
import type { dashboardLoader } from '../loaders'
import { DEFAULT_PERIOD } from '../periods'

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
  const { period, periodLabel, stats, sales, recentOrders, topBooks, lowStockBooks } =
    useLoaderData<typeof dashboardLoader>()
  const [tab, setTab] = useState<DashboardTab>('overview')
  const [, setSearchParams] = useSearchParams()
  const loading = useNavigation().state === 'loading'
  const periodName = presetLabel(period)

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <span className="text-[13px] text-ink-muted">{periodLabel}</span>
            <Select
              className="w-44"
              aria-label="Period"
              value={String(period)}
              onChange={(event) => {
                const value = event.target.value
                setSearchParams(value === String(DEFAULT_PERIOD) ? {} : { period: value }, { replace: true })
              }}
              options={PRESET_DAYS.map((days) => ({ value: String(days), label: presetLabel(days) }))}
            />
          </>
        }
      />

      <div className={cn('transition-opacity', loading && 'opacity-60')}>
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
            <SalesOverviewCard points={sales} periodName={periodName} />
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
          <ProductInsights topBooks={topBooks} lowStockBooks={lowStockBooks} periodName={periodName} />
        )}
      </div>
    </>
  )
}
