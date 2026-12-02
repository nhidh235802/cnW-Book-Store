import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { Button } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { CatalogTabs } from '@/admin/features/books/components/catalog-tabs'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { authorsApi } from '../api'
import { AuthorEditor } from '../components/author-editor'
import { AUTHOR_LIST, AUTHOR_SORTS } from '../list'
import type { authorsLoader } from '../loaders'
import type { AuthorRow } from '../types'

export function AuthorsPage() {
  const { rows, meta, state } = useLoaderData<typeof authorsLoader>()
  const editor = useEditorDialog<AuthorRow>()
  const del = useDeleteConfirm<AuthorRow>(authorsApi.remove)

  const columns: Column<AuthorRow>[] = [
    { key: 'name', header: 'Author', render: (author) => author.name },
    { key: 'books', header: 'Books', className: 'w-24', render: (author) => author.bookCount },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44',
      render: (author) => (
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={() => editor.openEdit(author)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => del.ask(author)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Authors" actions={<Button onClick={editor.openCreate}>+ Add Author</Button>} />
      <ServerListPanel
        state={state}
        spec={AUTHOR_LIST}
        rows={rows}
        total={meta.total}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(author) => author.id}
        noun="authors"
        searchPlaceholder="Search authors"
        sorts={AUTHOR_SORTS}
      />
      <AuthorEditor open={editor.isOpen} author={editor.item} onClose={editor.close} />
      <ConfirmDialog
        {...del.dialogProps}
        title="Delete author"
        message={`Delete “${del.target?.name ?? ''}”? This cannot be undone. Authors who still have books can't be deleted.`}
      />
    </>
  )
}
