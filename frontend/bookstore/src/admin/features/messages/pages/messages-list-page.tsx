import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatDate } from '@/admin/lib/format'
import { MESSAGE_STATUS } from '../constants'
import { MESSAGE_LIST, MESSAGE_SORTS, MESSAGE_TABS } from '../list'
import type { messagesLoader } from '../loaders'
import type { ContactMessage } from '../types'

const COLUMNS: Column<ContactMessage>[] = [
  {
    key: 'subject',
    header: 'Subject',
    className: 'max-w-64',
    render: (row) => (
      <Link to={paths.message(row.id)} className="block truncate font-medium text-brand-600 hover:underline">
        {row.subject}
      </Link>
    ),
  },
  {
    key: 'from',
    header: 'From',
    render: (row) => (
      <>
        <p>{row.name}</p>
        <p className="text-xs text-ink-muted">{row.email}</p>
      </>
    ),
  },
  { key: 'account', header: 'Account', render: (row) => (row.userId ? 'Member' : 'Guest') },
  { key: 'date', header: 'Sent', render: (row) => formatDate(row.createdAt) },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} config={MESSAGE_STATUS} /> },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <ButtonLink variant="subtle" size="sm" to={paths.message(row.id)}>
        View
      </ButtonLink>
    ),
  },
]

export function MessagesListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof messagesLoader>()

  return (
    <>
      <PageHeader title="Messages" description="Sent from the shop's contact form." />
      <ServerListPanel
        state={state}
        spec={MESSAGE_LIST}
        rows={rows}
        total={meta.total}
        tabs={MESSAGE_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        noun="messages"
        searchPlaceholder="Search by name, email or subject"
        sorts={MESSAGE_SORTS}
      />
    </>
  )
}
