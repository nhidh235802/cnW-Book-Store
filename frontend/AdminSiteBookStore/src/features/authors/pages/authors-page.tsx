import { useLoaderData } from 'react-router'
import { ListPanel } from '@/components/list/list-panel'
import { byDesc, byText, useListView, type ListViewConfig } from '@/components/list/use-list-view'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { CatalogTabs } from '@/features/books/components/catalog-tabs'
import { useEditorDialog } from '@/hooks/use-editor-dialog'
import { ACTIVE_STATUS } from '@/lib/status'
import { AuthorEditor } from '../components/author-editor'
import type { authorsLoader } from '../loaders'
import type { AuthorRow } from '../types'

const LIST_CONFIG: ListViewConfig<AuthorRow> = {
  searchText: (author) => author.name,
  filters: [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active', predicate: (author) => author.status === 'active' },
    { value: 'inactive', label: 'Inactive', predicate: (author) => author.status === 'inactive' },
  ],
  sorts: [
    { value: 'updated', label: 'Recently updated', compare: byDesc((author) => author.updatedAt) },
    { value: 'name', label: 'Name A–Z', compare: byText((author) => author.name) },
    { value: 'books', label: 'Most books', compare: byDesc((author) => author.bookCount) },
  ],
}

export function AuthorsPage() {
  const { authors } = useLoaderData<typeof authorsLoader>()
  const view = useListView(authors, LIST_CONFIG)
  const editor = useEditorDialog<AuthorRow>()

  const columns: Column<AuthorRow>[] = [
    { key: 'name', header: 'Author', render: (author) => author.name },
    { key: 'books', header: 'Books', className: 'w-24', render: (author) => author.bookCount },
    {
      key: 'status',
      header: 'Status',
      className: 'w-32',
      render: (author) => <StatusBadge status={author.status} config={ACTIVE_STATUS} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-32',
      render: (author) => (
        <Button variant="subtle" size="sm" onClick={() => editor.openEdit(author)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Authors" actions={<Button onClick={editor.openCreate}>+ Add Author</Button>} />
      <ListPanel
        view={view}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(author) => author.id}
        noun="authors"
        searchPlaceholder="Search authors"
      />
      <AuthorEditor open={editor.isOpen} author={editor.item} onClose={editor.close} />
    </>
  )
}
