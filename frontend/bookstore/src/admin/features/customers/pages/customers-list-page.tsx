import { useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byDesc, byText, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDate } from '@/admin/lib/format'
import { CUSTOMER_STATUS } from '../constants'
import type { customersListLoader } from '../loaders'
import type { CustomerRow } from '../types'

const LIST_CONFIG: ListViewConfig<CustomerRow> = {
  searchText: (customer) => `${customer.name} ${customer.email} ${customer.phone ?? ''}`,
  tabs: [
    { value: 'all', label: 'All customers' },
    { value: 'active', label: 'Active', predicate: (customer) => customer.status === 'active' },
    { value: 'unverified', label: 'Unverified', predicate: (customer) => customer.status === 'unverified' },
    { value: 'locked', label: 'Locked', predicate: (customer) => customer.status === 'locked' },
  ],
  sorts: [
    { value: 'registered', label: 'Recently registered', compare: byDesc((customer) => customer.registeredAt) },
    { value: 'name', label: 'Name A–Z', compare: byText((customer) => customer.name) },
    { value: 'spent', label: 'Top spenders', compare: byDesc((customer) => customer.totalSpent) },
    { value: 'orders', label: 'Most orders', compare: byDesc((customer) => customer.orderCount) },
  ],
}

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
  const { customers } = useLoaderData<typeof customersListLoader>()
  const view = useListView(customers, LIST_CONFIG)

  return (
    <>
      <PageHeader title="Customers" />
      <ListPanel
        view={view}
        columns={COLUMNS}
        getRowKey={(customer) => customer.id}
        noun="customers"
        searchPlaceholder="Search customers"
      />
    </>
  )
}
