import { useLoaderData } from 'react-router'
import { ListPanel } from '@/components/list/list-panel'
import { byAsc, byDesc, byText, useListView, type ListViewConfig } from '@/components/list/use-list-view'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { CatalogTabs } from '@/features/books/components/catalog-tabs'
import { useEditorDialog } from '@/hooks/use-editor-dialog'
import { ACTIVE_STATUS } from '@/lib/status'
import { CategoryEditor } from '../components/category-editor'
import type { categoriesLoader } from '../loaders'
import type { CategoryRow } from '../types'

const LIST_CONFIG: ListViewConfig<CategoryRow> = {
  searchText: (category) => `${category.name} ${category.slug}`,
  filters: [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active', predicate: (category) => category.status === 'active' },
    { value: 'inactive', label: 'Inactive', predicate: (category) => category.status === 'inactive' },
  ],
  sorts: [
    { value: 'updated', label: 'Recently updated', compare: byDesc((category) => category.updatedAt) },
    { value: 'name', label: 'Name A–Z', compare: byText((category) => category.name) },
    { value: 'books', label: 'Most books', compare: byDesc((category) => category.bookCount) },
    { value: 'books-asc', label: 'Fewest books', compare: byAsc((category) => category.bookCount) },
  ],
}

export function CategoriesPage() {
  const { categories } = useLoaderData<typeof categoriesLoader>()
  const view = useListView(categories, LIST_CONFIG)
  const editor = useEditorDialog<CategoryRow>()

  const columns: Column<CategoryRow>[] = [
    { key: 'name', header: 'Category', render: (category) => category.name },
    { key: 'books', header: 'Books', className: 'w-24', render: (category) => category.bookCount },
    {
      key: 'status',
      header: 'Status',
      className: 'w-32',
      render: (category) => <StatusBadge status={category.status} config={ACTIVE_STATUS} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-32',
      render: (category) => (
        <Button variant="subtle" size="sm" onClick={() => editor.openEdit(category)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Categories" actions={<Button onClick={editor.openCreate}>+ Add Category</Button>} />
      <ListPanel
        view={view}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(category) => category.id}
        noun="categories"
        searchPlaceholder="Search categories"
      />
      <CategoryEditor open={editor.isOpen} category={editor.item} onClose={editor.close} />
    </>
  )
}
