import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { STOCK_LEVEL, stockLevel } from '@/admin/features/books/constants'
import { AdjustStockDialog } from '../components/adjust-stock-dialog'
import { INVENTORY_LIST, INVENTORY_SORTS, INVENTORY_TABS } from '../list'
import type { inventoryLoader } from '../loaders'
import type { InventoryRow } from '../types'

export function InventoryPage() {
  const { rows, meta, state, stats, categories } = useLoaderData<typeof inventoryLoader>()
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null)

  const columns: Column<InventoryRow>[] = [
    {
      key: 'book',
      header: 'Book',
      className: 'max-md:min-w-52',
      render: (book) => <CellTitle title={book.title} subtitle={book.authorName} />,
    },
    { key: 'category', header: 'Category', render: (book) => book.categoryName },
    { key: 'stock', header: 'Stock', render: (book) => book.stock },
    {
      key: 'status',
      header: 'Status',
      render: (book) => <StatusBadge status={stockLevel(book)} config={STOCK_LEVEL} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (book) => (
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={() => setAdjusting(book)}>
            Adjust stock
          </Button>
          <ButtonLink variant="subtle" size="sm" to={paths.inventoryHistory(book.id)}>
            History
          </ButtonLink>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Inventory"
        actions={
          <>
            <ButtonLink variant="secondary" to={paths.inventoryImports}>
              Import history
            </ButtonLink>
            <ButtonLink to={paths.inventoryImportNew}>+ New import</ButtonLink>
          </>
        }
      />
      <ServerListPanel
        state={state}
        spec={INVENTORY_LIST}
        rows={rows}
        total={meta.total}
        tabs={INVENTORY_TABS.map((tab) => ({ ...tab, count: stats[tab.value] }))}
        columns={columns}
        getRowKey={(book) => book.id}
        noun="books"
        searchPlaceholder="Search by title or author"
        sorts={INVENTORY_SORTS}
        filters={[
          { key: 'categoryId', label: 'Category', options: [{ value: '', label: 'All categories' }, ...categories] },
        ]}
      />
      {/* Lấy lại dòng mới nhất: sau khi bị từ chối, trang tải lại và tồn có thể đã khác. */}
      <AdjustStockDialog
        book={adjusting && (rows.find((row) => row.id === adjusting.id) ?? adjusting)}
        onClose={() => setAdjusting(null)}
      />
    </>
  )
}
