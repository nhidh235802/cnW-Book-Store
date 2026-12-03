import { Link, useLoaderData, useNavigation } from 'react-router'
import { paths } from '@/admin/app/paths'
import { useListControls } from '@/admin/components/list/server-list'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import { Card } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { Pagination } from '@/admin/components/ui/pagination'
import { cn } from '@/admin/lib/cn'
import { formatDateTime } from '@/admin/lib/format'
import { MOVEMENT_TYPE } from '../constants'
import { MOVEMENT_LIST } from '../list'
import type { movementsLoader } from '../loaders'
import type { StockMovement } from '../types'

const COLUMNS: Column<StockMovement>[] = [
  { key: 'date', header: 'Date', render: (row) => formatDateTime(row.createdAt) },
  { key: 'type', header: 'Type', render: (row) => <StatusBadge status={row.type} config={MOVEMENT_TYPE} /> },
  {
    key: 'change',
    header: 'Change',
    render: (row) => (
      <span className={cn('font-medium', row.quantity < 0 ? 'text-danger-fg' : 'text-success-fg')}>
        {row.quantity > 0 ? `+${row.quantity}` : row.quantity}
      </span>
    ),
  },
  { key: 'after', header: 'Stock after', render: (row) => row.stockAfter },
  {
    key: 'reference',
    header: 'Reference',
    render: (row) =>
      row.reference ? (
        <Link to={row.reference.to} className="text-brand-600 hover:underline">
          {row.reference.label}
        </Link>
      ) : (
        '—'
      ),
  },
  { key: 'note', header: 'Note', className: 'max-w-64', render: (row) => row.note ?? '—' },
  { key: 'by', header: 'By', render: (row) => row.createdByName ?? '—' },
]

export function MovementHistoryPage() {
  const { book, rows, meta, state } = useLoaderData<typeof movementsLoader>()
  const controls = useListControls(MOVEMENT_LIST)
  const loading = useNavigation().state === 'loading'

  return (
    <>
      <PageHeader
        title={book.title}
        description={`${book.authorName} · ${book.stock} in stock${book.deleted ? ' · Deleted book' : ''}`}
        actions={
          !book.deleted && (
            <ButtonLink to={`${paths.inventoryImportNew}?bookId=${encodeURIComponent(book.id)}`}>
              + New import
            </ButtonLink>
          )
        }
      />
      <Card>
        <div className={cn('transition-opacity', loading && 'opacity-60')}>
          <DataTable
            columns={COLUMNS}
            rows={rows}
            getRowKey={(row) => row.id}
            emptyMessage="This book's stock has not changed yet."
          />
        </div>
        <Pagination
          page={state.page}
          pageSize={state.pageSize}
          total={meta.total}
          noun="movements"
          onPageChange={controls.setPage}
          onPageSizeChange={controls.setPageSize}
        />
      </Card>
    </>
  )
}
