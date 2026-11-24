import { paths } from '@/app/paths'
import { StatusBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { CellTitle, DataTable, type Column } from '@/components/ui/data-table'
import { STOCK_LEVEL, stockLevel } from '@/features/books/constants'
import type { BookRow } from '@/features/books/types'
import type { BestSeller } from '@/features/reports/best-sellers'
import { formatCurrency } from '@/lib/format'

const TOP_BOOK_COLUMNS: Column<BestSeller>[] = [
  { key: 'book', header: 'Book', render: (book) => <CellTitle title={book.title} subtitle={book.author} /> },
  { key: 'units', header: 'Units sold', align: 'right', render: (book) => book.unitsSold },
  { key: 'revenue', header: 'Revenue', align: 'right', render: (book) => formatCurrency(book.revenue) },
]

const LOW_STOCK_COLUMNS: Column<BookRow>[] = [
  { key: 'book', header: 'Book', render: (book) => <CellTitle title={book.title} subtitle={book.id} /> },
  { key: 'stock', header: 'Stock', align: 'right', render: (book) => book.stock },
  { key: 'status', header: 'Status', render: (book) => <StatusBadge status={stockLevel(book)} config={STOCK_LEVEL} /> },
]

interface ProductInsightsProps {
  topBooks: readonly BestSeller[]
  lowStockBooks: readonly BookRow[]
}

/** Tab "Product insights" trên Dashboard: sách bán chạy + sách sắp hết hàng. */
export function ProductInsights({ topBooks, lowStockBooks }: ProductInsightsProps) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Top selling books" />
        <DataTable columns={TOP_BOOK_COLUMNS} rows={topBooks} getRowKey={(book) => book.bookId} />
      </Card>
      <Card>
        <CardHeader
          title="Needs restocking"
          aside={
            <ButtonLink to={paths.inventory} variant="ghost" size="sm">
              Open inventory →
            </ButtonLink>
          }
        />
        <DataTable
          columns={LOW_STOCK_COLUMNS}
          rows={lowStockBooks}
          getRowKey={(book) => book.id}
          emptyMessage="All books are well stocked."
        />
      </Card>
    </div>
  )
}
