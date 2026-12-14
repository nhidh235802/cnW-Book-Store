import { useState } from 'react'
import { useLoaderData, useLocation } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel, type FilterDef } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { Column } from '@/admin/components/ui/data-table'
import { FormError } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { TONE_TEXT_CLASSES } from '@/admin/components/ui/styles'
import { useAction } from '@/admin/hooks/use-action'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { formatCurrency } from '@/admin/lib/format'
import { booksApi, type BulkBookAction, type BulkResult } from '../api'
import { BookCover } from '../components/book-cover'
import { CatalogTabs } from '../components/catalog-tabs'
import { PUBLICATION_STATUS, STOCK_LEVEL, stockLevel } from '../constants'
import { BOOK_LIST, BOOK_SORTS, BOOK_STATUS_OPTIONS, BOOK_STOCK_OPTIONS } from '../list'
import type { booksListLoader } from '../loaders'
import type { BookRow } from '../types'

const NO_SELECTION: ReadonlySet<string> = new Set()

const BULK_ACTIONS: { action: Exclude<BulkBookAction, 'delete'>; label: string; done: string }[] = [
  { action: 'activate', label: 'Put on sale', done: 'put on sale' },
  { action: 'hide', label: 'Hide', done: 'hidden' },
  { action: 'discontinue', label: 'Discontinue', done: 'discontinued' },
]

interface BulkOutcome extends BulkResult {
  done: string
}

export function BooksListPage() {
  const { rows, meta, state, options } = useLoaderData<typeof booksListLoader>()
  const { search } = useLocation()
  const del = useDeleteConfirm<BookRow>(booksApi.remove)

  // Lựa chọn gắn với URL hiện tại: đổi trang/bộ lọc/từ khóa thì tự bỏ chọn.
  const [selection, setSelection] = useState<{ search: string; ids: ReadonlySet<string> }>({
    search,
    ids: NO_SELECTION,
  })
  const selected = selection.search === search ? selection.ids : NO_SELECTION
  const selectedIds = rows.filter((book) => selected.has(book.id)).map((book) => book.id)

  const [outcome, setOutcome] = useState<BulkOutcome | null>(null)
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false)
  const bulk = useAction(async (action: BulkBookAction, done: string, ids: string[]) => {
    const result = await booksApi.bulk(action, ids)
    setOutcome({ ...result, done })
    return result
  })

  async function runBulk(action: BulkBookAction, done: string) {
    setOutcome(null)
    if (await bulk.run(action, done, selectedIds)) {
      setSelection({ search, ids: NO_SELECTION })
      return true
    }
    return false
  }

  const filters: FilterDef[] = [
    { key: 'status', label: 'Status', options: BOOK_STATUS_OPTIONS },
    {
      key: 'categoryId',
      label: 'Category',
      options: [{ value: '', label: 'All categories' }, ...options.categories],
    },
    {
      key: 'authorId',
      label: 'Author',
      options: [{ value: '', label: 'All authors' }, ...options.authors],
    },
    { key: 'stock', label: 'Stock', options: BOOK_STOCK_OPTIONS },
  ]

  const columns: Column<BookRow>[] = [
    {
      key: 'book',
      header: 'Book',
      className: 'max-md:min-w-60',
      render: (book) => (
        <div className="flex items-center gap-3">
          <BookCover src={book.coverUrl} title={book.title} />
          <div>
            <div className="font-medium">{book.title}</div>
            <div className="mt-0.5 text-xs text-ink-muted">{book.authorName}</div>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (book) => book.categoryName },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (book) => (
        <>
          {formatCurrency(book.salePrice ?? book.price)}
          {book.salePrice !== null && (
            <div className="text-xs text-ink-muted line-through">{formatCurrency(book.price)}</div>
          )}
        </>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (book) => {
        const level = STOCK_LEVEL[stockLevel(book)]
        return (
          <span className={TONE_TEXT_CLASSES[level.tone]}>
            {book.stock} ({level.label})
          </span>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (book) => <StatusBadge status={book.status} config={PUBLICATION_STATUS} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44',
      render: (book) => (
        <div className="flex gap-2">
          <ButtonLink to={paths.bookEdit(book.id)} variant="subtle" size="sm">
            Edit
          </ButtonLink>
          <Button variant="danger" size="sm" onClick={() => del.ask(book)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  const toolbar = (
    <>
      {selectedIds.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="flex flex-wrap items-center gap-2 border-y border-line bg-brand-50 px-6 py-2.5"
        >
          <span className="mr-2 text-sm font-medium text-ink">{selectedIds.length} selected</span>
          {BULK_ACTIONS.map(({ action, label, done }) => (
            <Button
              key={action}
              variant="secondary"
              size="sm"
              disabled={bulk.pending}
              onClick={() => runBulk(action, done)}
            >
              {label}
            </Button>
          ))}
          <Button
            variant="danger"
            size="sm"
            disabled={bulk.pending}
            onClick={() => {
              bulk.resetError()
              setConfirmingBulkDelete(true)
            }}
          >
            Delete
          </Button>
          <Button
            variant="subtle"
            size="sm"
            className="ml-auto"
            onClick={() => setSelection({ search, ids: NO_SELECTION })}
          >
            Clear selection
          </Button>
        </div>
      )}
      {(bulk.error || outcome) && (
        <div className="space-y-2 px-6 py-3">
          <FormError message={bulk.error} />
          {outcome && <BulkSummary outcome={outcome} />}
        </div>
      )}
    </>
  )

  return (
    <>
      <PageHeader title="Books" actions={<ButtonLink to={paths.bookNew}>+ Add Book</ButtonLink>} />
      <ServerListPanel
        state={state}
        spec={BOOK_LIST}
        rows={rows}
        total={meta.total}
        header={<CatalogTabs />}
        columns={columns}
        getRowKey={(book) => book.id}
        noun="books"
        searchPlaceholder="Search by title, author or slug"
        sorts={BOOK_SORTS}
        filters={filters}
        toolbar={toolbar}
        selection={{ selected, onChange: (ids) => setSelection({ search, ids }) }}
      />

      <ConfirmDialog
        {...del.dialogProps}
        title="Delete book"
        message={`Delete “${del.target?.title ?? ''}”? It disappears from the shop and this list. Past orders keep their own copy of the book details.`}
      />
      <ConfirmDialog
        open={confirmingBulkDelete}
        pending={bulk.pending}
        error={bulk.error}
        title="Delete selected books"
        message={`Delete ${selectedIds.length} selected book${selectedIds.length === 1 ? '' : 's'}? They disappear from the shop and this list. Past orders keep their own copy of the book details.`}
        onClose={() => setConfirmingBulkDelete(false)}
        onConfirm={async () => {
          if (await runBulk('delete', 'deleted')) setConfirmingBulkDelete(false)
        }}
      />
    </>
  )
}

/** "3 books hidden." + lý do từng cuốn lỗi (sách đã bị xóa ở nơi khác, v.v.). */
function BulkSummary({ outcome }: { outcome: BulkOutcome }) {
  const { succeeded, failed, done } = outcome
  return (
    <div role="status" className="text-sm text-ink-soft">
      {succeeded > 0 && (
        <p>
          {succeeded} book{succeeded === 1 ? '' : 's'} {done}.
        </p>
      )}
      {failed.length > 0 && (
        <p className="text-danger-fg">
          {failed.length} could not be changed: {[...new Set(failed.map((item) => item.reason))].join('; ')}.
        </p>
      )}
    </div>
  )
}
