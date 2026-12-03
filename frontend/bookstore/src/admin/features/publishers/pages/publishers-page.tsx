import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { Button } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { CatalogTabs } from '@/admin/features/books/components/catalog-tabs'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { publishersApi } from '../api'
import { PublisherEditor } from '../components/publisher-editor'
import { PUBLISHER_LIST, PUBLISHER_SORTS } from '../list'
import type { publishersLoader } from '../loaders'
import type { Publisher } from '../types'

export function PublishersPage() {
  const { rows, meta, state } = useLoaderData<typeof publishersLoader>()
  const editor = useEditorDialog<Publisher>()
  const del = useDeleteConfirm<Publisher>(publishersApi.remove)

  const columns: Column<Publisher>[] = [
    { key: 'name', header: 'Publisher', render: (publisher) => <span className="font-medium">{publisher.name}</span> },
    { key: 'slug', header: 'Slug', render: (publisher) => publisher.slug },
    { key: 'books', header: 'Books', className: 'w-24', render: (publisher) => publisher.bookCount },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44',
      render: (publisher) => (
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={() => editor.openEdit(publisher)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => del.ask(publisher)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Publishers" actions={<Button onClick={editor.openCreate}>+ Add Publisher</Button>} />
      <ServerListPanel
        state={state}
        spec={PUBLISHER_LIST}
        rows={rows}
        total={meta.total}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(publisher) => publisher.id}
        noun="publishers"
        searchPlaceholder="Search publishers"
        sorts={PUBLISHER_SORTS}
      />
      <PublisherEditor open={editor.isOpen} publisher={editor.item} onClose={editor.close} />
      <ConfirmDialog
        {...del.dialogProps}
        title="Delete publisher"
        message={`Delete “${del.target?.name ?? ''}”? This cannot be undone. Publishers that still have books can't be deleted.`}
      />
    </>
  )
}
