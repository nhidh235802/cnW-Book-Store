import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatDate } from '@/admin/lib/format'
import { COMPLAINT_STATUS, COMPLAINT_TYPE_LABELS } from '../constants'
import { COMPLAINT_LIST, COMPLAINT_SORTS, COMPLAINT_TABS, COMPLAINT_TYPE_OPTIONS } from '../list'
import type { complaintsListLoader } from '../loaders'
import type { Complaint } from '../types'

const COLUMNS: Column<Complaint>[] = [
  {
    key: 'code',
    header: 'Complaint',
    render: (row) => (
      <Link to={paths.complaint(row.id)} className="font-medium text-brand-600 hover:underline">
        {row.code}
      </Link>
    ),
  },
  { key: 'customer', header: 'Customer', render: (row) => row.customerName },
  { key: 'subject', header: 'Subject', className: 'max-w-64', render: (row) => <p className="truncate">{row.subject}</p> },
  { key: 'type', header: 'Type', render: (row) => COMPLAINT_TYPE_LABELS[row.type] },
  { key: 'order', header: 'Order', render: (row) => row.orderCode ?? '—' },
  { key: 'date', header: 'Sent', render: (row) => formatDate(row.createdAt) },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} config={COMPLAINT_STATUS} /> },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <ButtonLink variant="subtle" size="sm" to={paths.complaint(row.id)}>
        View
      </ButtonLink>
    ),
  },
]

export function ComplaintsListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof complaintsListLoader>()

  return (
    <>
      <PageHeader title="Complaints" />
      <ServerListPanel
        state={state}
        spec={COMPLAINT_LIST}
        rows={rows}
        total={meta.total}
        tabs={COMPLAINT_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        filters={[{ key: 'type', label: 'Type', options: COMPLAINT_TYPE_OPTIONS }]}
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        noun="complaints"
        searchPlaceholder="Search by code, subject or email"
        sorts={COMPLAINT_SORTS}
      />
    </>
  )
}
