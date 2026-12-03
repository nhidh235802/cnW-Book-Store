import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { Button } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { Dialog } from '@/admin/components/ui/dialog'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { formatDateTime } from '@/admin/lib/format'
import { AuditEntryDetail } from '../components/audit-entry-detail'
import { AUDIT_DATE_OPTIONS, AUDIT_LIST, AUDIT_SORTS, ENTITY_LABELS, ENTITY_OPTIONS, actionLabel } from '../list'
import type { auditLoader } from '../loaders'
import type { AuditEntry } from '../types'

export function AuditLogPage() {
  const { rows, meta, state } = useLoaderData<typeof auditLoader>()
  const detail = useEditorDialog<AuditEntry>()

  const columns: Column<AuditEntry>[] = [
    {
      key: 'when',
      header: 'When',
      render: (entry) => <span className="text-xs whitespace-nowrap">{formatDateTime(entry.createdAt)}</span>,
    },
    {
      key: 'admin',
      header: 'Admin',
      render: (entry) => <CellTitle title={entry.adminName ?? 'Unknown'} subtitle={entry.adminEmail} />,
    },
    {
      key: 'action',
      header: 'Action',
      render: (entry) => <CellTitle title={actionLabel(entry.action)} subtitle={entry.action} />,
    },
    {
      key: 'record',
      header: 'Record',
      render: (entry) => (
        <CellTitle
          title={ENTITY_LABELS[entry.entityType] ?? entry.entityType}
          subtitle={entry.entityId?.slice(0, 8)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (entry) => (
        <Button variant="subtle" size="sm" onClick={() => detail.openEdit(entry)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Audit log" description="What admins changed, and when. Entries cannot be edited." />
      <ServerListPanel
        state={state}
        spec={AUDIT_LIST}
        rows={rows}
        total={meta.total}
        columns={columns}
        getRowKey={(entry) => entry.id}
        noun="entries"
        searchPlaceholder="Search by admin, action or record id"
        sorts={AUDIT_SORTS}
        filters={[
          { key: 'entity', label: 'Record type', options: ENTITY_OPTIONS },
          { key: 'date', label: 'Date', options: AUDIT_DATE_OPTIONS },
        ]}
        emptyMessage="No entries match."
      />
      <Dialog open={detail.isOpen} title="Audit entry" size="lg" onClose={detail.close}>
        {detail.item && <AuditEntryDetail entry={detail.item} onClose={detail.close} />}
      </Dialog>
    </>
  )
}
