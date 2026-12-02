import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { PageHeader } from '@/admin/components/ui/page-header'
import { pickOrderColumns } from '../components/order-columns'
import { ORDER_DATE_OPTIONS, ORDER_LIST, ORDER_METHOD_OPTIONS, ORDER_SORTS, ORDER_TABS } from '../list'
import type { ordersListLoader } from '../loaders'

const COLUMNS = pickOrderColumns(['id', 'customer', 'date', 'items', 'total', 'payment', 'status', 'actions'])

export function OrdersListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof ordersListLoader>()

  return (
    <>
      <PageHeader title="Orders" />
      <ServerListPanel
        state={state}
        spec={ORDER_LIST}
        rows={rows}
        total={meta.total}
        tabs={ORDER_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={COLUMNS}
        getRowKey={(order) => order.id}
        noun="orders"
        searchPlaceholder="Search by order code, name, phone or email"
        sorts={ORDER_SORTS}
        filters={[
          { key: 'method', label: 'Payment method', options: ORDER_METHOD_OPTIONS },
          { key: 'date', label: 'Date', options: ORDER_DATE_OPTIONS },
        ]}
      />
    </>
  )
}
