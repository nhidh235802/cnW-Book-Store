import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDate } from '@/admin/lib/format'
import { RETURN_STATUS } from '../constants'
import { RETURN_LIST, RETURN_SORTS, RETURN_TABS } from '../list'
import type { returnsListLoader } from '../loaders'
import type { ReturnRequest } from '../types'

const COLUMNS: Column<ReturnRequest>[] = [
  {
    key: 'order',
    header: 'Order',
    render: (row) => (
      <Link to={paths.returnRequest(row.id)} className="font-medium text-brand-600 hover:underline">
        {row.orderCode}
      </Link>
    ),
  },
  { key: 'customer', header: 'Customer', render: (row) => row.customerName },
  { key: 'reason', header: 'Reason', className: 'max-w-64', render: (row) => <p className="truncate">{row.reason}</p> },
  // Chưa duyệt thì hiện số sẽ hoàn nếu duyệt (không gồm phí ship).
  { key: 'refund', header: 'Refund', render: (row) => formatCurrency(row.refundAmount ?? row.subtotal - row.discount) },
  { key: 'date', header: 'Requested', render: (row) => formatDate(row.createdAt) },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} config={RETURN_STATUS} /> },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <ButtonLink variant="subtle" size="sm" to={paths.returnRequest(row.id)}>
        View
      </ButtonLink>
    ),
  },
]

export function ReturnsListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof returnsListLoader>()

  return (
    <>
      <PageHeader title="Returns" />
      <ServerListPanel
        state={state}
        spec={RETURN_LIST}
        rows={rows}
        total={meta.total}
        tabs={RETURN_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        noun="return requests"
        searchPlaceholder="Search by order code"
        sorts={RETURN_SORTS}
      />
    </>
  )
}
