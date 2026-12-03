import { paths } from '@/admin/app/paths'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import { Card, CardHeader } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { STOCK_LEVEL, stockLevel } from '@/admin/features/books/constants'
import type { BestSeller } from '@/admin/features/reports/types'
import { formatCurrency } from '@/admin/lib/format'
import type { LowStockBook } from '../types'

const TOP_BOOK_COLUMNS: Column<BestSeller>[] = [
  { key: 'book', header: 'Book', render: (book) => <span className="font-medium">{book.title}</span> },
  { key: 'units', header: 'Units sold', align: 'right', render: (book) => book.quantitySold },
  { key: 'revenue', header: 'Revenue', align: 'right', render: (book) => formatCurrency(book.revenue) },
]

const LOW_STOCK_COLUMNS: Column<LowStockBook>[] = [
  { key: 'book', header: 'Book', render: (book) => <span className="font-medium">{book.title}</span> },
  { key: 'stock', header: 'Stock', align: 'right', render: (book) => book.stock },
  { key: 'status', header: 'Status', render: (book) => <StatusBadge status={stockLevel(book)} config={STOCK_LEVEL} /> },
]

interface ProductInsightsProps {
  topBooks: readonly BestSeller[]
  lowStockBooks: readonly LowStockBook[]
  /** Vd. "Last 30 days": khoảng của bảng bán chạy. */
  periodName: string
}

/** Tab "Product insights" trên Dashboard: sách bán chạy + sách sắp hết hàng. */
export function ProductInsights({ topBooks, lowStockBooks, periodName }: ProductInsightsProps) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Top selling books" />
        <DataTable
          columns={TOP_BOOK_COLUMNS}
          rows={topBooks}
          getRowKey={(book) => book.bookId}
          emptyMessage={`No completed orders in the ${periodName.toLowerCase()}.`}
        />
      </Card>
      <Card>
        <CardHeader
          title="Needs restocking"
          description="Low or out of stock, fewest first (up to 20)"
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
