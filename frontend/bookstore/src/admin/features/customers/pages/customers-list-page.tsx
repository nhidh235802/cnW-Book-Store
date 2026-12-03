import { useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDate } from '@/admin/lib/format'
import { CUSTOMER_STATUS } from '../constants'
import { CUSTOMER_LIST, CUSTOMER_SORTS, CUSTOMER_TABS } from '../list'
import type { customersListLoader } from '../loaders'
import type { CustomerRow } from '../types'

const COLUMNS: Column<CustomerRow>[] = [
  {
    key: 'customer',
    header: 'Customer',
    render: (customer) => <CellTitle title={customer.name} subtitle={customer.email} />,
  },
  { key: 'phone', header: 'Phone', render: (customer) => customer.phone ?? '—' },
  { key: 'registered', header: 'Registered', render: (customer) => formatDate(customer.registeredAt) },
  { key: 'orders', header: 'Orders', render: (customer) => customer.orderCount },
  { key: 'spent', header: 'Total spent', align: 'right', render: (customer) => formatCurrency(customer.totalSpent) },
  {
    key: 'status',
    header: 'Status',
    render: (customer) => <StatusBadge status={customer.status} config={CUSTOMER_STATUS} />,
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (customer) => (
      <ButtonLink to={paths.customer(customer.id)} variant="subtle" size="sm">
        View details
      </ButtonLink>
    ),
  },
]

export function CustomersListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof customersListLoader>()

  return (
    <>
      <PageHeader title="Customers" />
      <ServerListPanel
        state={state}
        spec={CUSTOMER_LIST}
        rows={rows}
        total={meta.total}
        tabs={CUSTOMER_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={COLUMNS}
        getRowKey={(customer) => customer.id}
        noun="customers"
        searchPlaceholder="Search by name, email or phone"
        sorts={CUSTOMER_SORTS}
      />
    </>
  )
}
