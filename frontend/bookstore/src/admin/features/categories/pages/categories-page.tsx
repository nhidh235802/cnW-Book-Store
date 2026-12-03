import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { useBulkDelete } from '@/admin/components/list/use-bulk-delete'
import { Button } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { CatalogTabs } from '@/admin/features/books/components/catalog-tabs'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { categoriesApi } from '../api'
import { CategoryEditor } from '../components/category-editor'
import { CATEGORY_LEVELS, CATEGORY_LIST, CATEGORY_SORTS } from '../list'
import type { categoriesLoader } from '../loaders'
import type { CategoryRow } from '../types'

export function CategoriesPage() {
  const { rows, meta, state, lookups } = useLoaderData<typeof categoriesLoader>()
  const editor = useEditorDialog<CategoryRow>()
  const del = useDeleteConfirm<CategoryRow>(categoriesApi.remove)
  const bulk = useBulkDelete({
    rowIds: rows.map((category) => category.id),
    remove: categoriesApi.bulkRemove,
    noun: { one: 'category', many: 'categories' },
    warning: "This cannot be undone. Categories that still have books or subcategories are kept.",
  })

  const columns: Column<CategoryRow>[] = [
    { key: 'name', header: 'Category', render: (category) => category.name },
    { key: 'books', header: 'Books', className: 'w-24', render: (category) => category.bookCount },
    { key: 'parent', header: 'Parent', render: (category) => category.parentName ?? '—' },
    { key: 'order', header: 'Shop order', className: 'w-28', render: (category) => category.sortOrder },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44',
      render: (category) => (
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={() => editor.openEdit(category)}>
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => del.ask(category)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Categories" actions={<Button onClick={editor.openCreate}>+ Add Category</Button>} />
      <ServerListPanel
        state={state}
        spec={CATEGORY_LIST}
        rows={rows}
        total={meta.total}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(category) => category.id}
        noun="categories"
        searchPlaceholder="Search categories"
        sorts={CATEGORY_SORTS}
        filters={[{ key: 'level', label: 'Level', options: CATEGORY_LEVELS }]}
        toolbar={bulk.toolbar}
        selection={bulk.selection}
      />
      {bulk.dialog}
      <CategoryEditor open={editor.isOpen} category={editor.item} lookups={lookups} onClose={editor.close} />
      <ConfirmDialog
        {...del.dialogProps}
        title="Delete category"
        message={`Delete “${del.target?.name ?? ''}”? This cannot be undone. Categories that still have books or subcategories can't be deleted.`}
      />
    </>
  )
}
