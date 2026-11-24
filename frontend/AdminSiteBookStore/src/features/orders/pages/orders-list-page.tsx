import { useLoaderData } from 'react-router'
import { ListPanel } from '@/components/list/list-panel'
import { byAsc, byDesc, useListView, type ListViewConfig } from '@/components/list/use-list-view'
import { PageHeader } from '@/components/ui/page-header'
import { today } from '@/lib/format'
import { pickOrderColumns } from '../components/order-columns'
import { orderTotal } from '../constants'
import type { ordersListLoader } from '../loaders'
import type { Order } from '../types'

/** Số ngày giữa ngày đặt hàng và hôm nay. */
function daysAgo(isoDate: string): number {
  const ms = new Date(`${today()}T00:00:00`).getTime() - new Date(`${isoDate}T00:00:00`).getTime()
  return ms / 86_400_000
}

const LIST_CONFIG: ListViewConfig<Order> = {
  searchText: (order) => `${order.id} ${order.customerName} ${order.customerEmail}`,
  tabs: [
    { value: 'all', label: 'All orders' },
    { value: 'processing', label: 'Processing', predicate: (order) => order.status === 'processing' },
    { value: 'shipped', label: 'Shipped', predicate: (order) => order.status === 'shipped' },
    { value: 'delivered', label: 'Delivered', predicate: (order) => order.status === 'delivered' },
  ],
  filters: [
    { value: 'any', label: 'Any date' },
    { value: '7d', label: 'Last 7 days', predicate: (order) => daysAgo(order.placedAt) <= 7 },
    { value: '30d', label: 'Last 30 days', predicate: (order) => daysAgo(order.placedAt) <= 30 },
    { value: '90d', label: 'Last 90 days', predicate: (order) => daysAgo(order.placedAt) <= 90 },
  ],
  sorts: [
    { value: 'newest', label: 'Newest first', compare: byDesc((order) => order.placedAt) },
    { value: 'oldest', label: 'Oldest first', compare: byAsc((order) => order.placedAt) },
    { value: 'total', label: 'Highest total', compare: byDesc(orderTotal) },
  ],
}

const COLUMNS = pickOrderColumns(['id', 'customer', 'date', 'items', 'total', 'payment', 'status', 'actions'])

export function OrdersListPage() {
  const { orders } = useLoaderData<typeof ordersListLoader>()
  const view = useListView(orders, LIST_CONFIG)

  return (
    <>
      <PageHeader title="Orders" />
      <ListPanel
        view={view}
        columns={COLUMNS}
        getRowKey={(order) => order.id}
        noun="orders"
        searchPlaceholder="Search orders"
      />
    </>
  )
}
