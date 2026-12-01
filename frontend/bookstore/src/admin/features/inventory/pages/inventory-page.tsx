import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byAsc, byDesc, byText, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { STOCK_LEVEL, stockLevel } from '@/admin/features/books/constants'
import type { BookRow } from '@/admin/features/books/types'
import { AdjustStockDialog } from '../components/adjust-stock-dialog'
import type { inventoryLoader } from '../loaders'

/** Bộ lọc danh mục được sinh từ chính dữ liệu (không cần gọi thêm API). */
function buildConfig(books: readonly BookRow[]): ListViewConfig<BookRow> {
  const categoryNames = [...new Set(books.map((book) => book.categoryName))].sort()

  return {
    searchText: (book) => `${book.title} ${book.authorName}`,
    tabs: [
      { value: 'all', label: 'All' },
      { value: 'low', label: 'Low stock', predicate: (book) => stockLevel(book) === 'low_stock' },
      { value: 'out', label: 'Out of stock', predicate: (book) => stockLevel(book) === 'out_of_stock' },
    ],
    filters: [
      { value: 'all', label: 'All categories' },
      ...categoryNames.map((name) => ({
        value: name,
        label: name,
        predicate: (book: BookRow) => book.categoryName === name,
      })),
    ],
    sorts: [
      { value: 'updated', label: 'Recently updated', compare: byDesc((book) => book.updatedAt) },
      { value: 'stock-asc', label: 'Stock: low to high', compare: byAsc((book) => book.stock) },
      { value: 'stock-desc', label: 'Stock: high to low', compare: byDesc((book) => book.stock) },
      { value: 'title', label: 'Title A–Z', compare: byText((book) => book.title) },
    ],
  }
}

export function InventoryPage() {
  const { books } = useLoaderData<typeof inventoryLoader>()
  const view = useListView(books, buildConfig(books))
  const [adjusting, setAdjusting] = useState<BookRow | null>(null)

  const columns: Column<BookRow>[] = [
    {
      key: 'book',
      header: 'Book',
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
        <Button variant="subtle" size="sm" onClick={() => setAdjusting(book)}>
          Adjust stock
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Inventory" />
      <ListPanel
        view={view}
        showTabCounts
        columns={columns}
        getRowKey={(book) => book.id}
        noun="books"
        searchPlaceholder="Search books"
      />
      <AdjustStockDialog book={adjusting} onClose={() => setAdjusting(null)} />
    </>
  )
}
