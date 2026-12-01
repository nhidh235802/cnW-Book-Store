import { useLoaderData } from 'react-router'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byAsc, byDesc, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { PageHeader } from '@/admin/components/ui/page-header'
import { daysAgo } from '@/admin/lib/format'
import { pickOrderColumns } from '../components/order-columns'
import type { ordersListLoader } from '../loaders'
import type { Order } from '../types'

const LIST_CONFIG: ListViewConfig<Order> = {
  searchText: (order) => `${order.code} ${order.customerName} ${order.customerEmail}`,
  tabs: [
    { value: 'all', label: 'All orders' },
    {
      value: 'pending',
      label: 'Awaiting confirmation',
      predicate: (order) => order.status === 'pending_confirmation',
    },
    { value: 'confirmed', label: 'Confirmed', predicate: (order) => order.status === 'confirmed' },
    { value: 'shipping', label: 'Shipping', predicate: (order) => order.status === 'shipping' },
    { value: 'delivered', label: 'Delivered', predicate: (order) => order.status === 'delivered' },
    { value: 'completed', label: 'Completed', predicate: (order) => order.status === 'completed' },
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
    { value: 'total', label: 'Highest total', compare: byDesc((order) => order.total) },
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
