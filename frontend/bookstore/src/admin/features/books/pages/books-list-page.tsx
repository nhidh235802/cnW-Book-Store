import { useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byAsc, byDesc, byText, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { StatusBadge } from '@/admin/components/ui/badge'
import { ButtonLink } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { TONE_TEXT_CLASSES } from '@/admin/components/ui/styles'
import { formatCurrency } from '@/admin/lib/format'
import { BookCover } from '../components/book-cover'
import { CatalogTabs } from '../components/catalog-tabs'
import { PUBLICATION_STATUS, STOCK_LEVEL, stockLevel } from '../constants'
import type { booksListLoader } from '../loaders'
import type { BookRow } from '../types'

const LIST_CONFIG: ListViewConfig<BookRow> = {
  searchText: (book) => `${book.title} ${book.authorName} ${book.slug} ${book.categoryName}`,
  filters: [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'On sale', predicate: (book) => book.status === 'active' },
    { value: 'hidden', label: 'Hidden', predicate: (book) => book.status === 'hidden' },
    { value: 'discontinued', label: 'Discontinued', predicate: (book) => book.status === 'discontinued' },
  ],
  sorts: [
    { value: 'updated', label: 'Recently updated', compare: byDesc((book) => book.updatedAt) },
    { value: 'title', label: 'Title A–Z', compare: byText((book) => book.title) },
    { value: 'price', label: 'Price: low to high', compare: byAsc((book) => book.salePrice ?? book.price) },
    { value: 'stock', label: 'Stock: low to high', compare: byAsc((book) => book.stock) },
  ],
}

const COLUMNS: Column<BookRow>[] = [
  {
    key: 'book',
    header: 'Book',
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
    render: (book) => (
      <ButtonLink to={paths.bookEdit(book.id)} variant="subtle" size="sm">
        Edit
      </ButtonLink>
    ),
  },
]

export function BooksListPage() {
  const { books } = useLoaderData<typeof booksListLoader>()
  const view = useListView(books, LIST_CONFIG)

  return (
    <>
      <PageHeader title="Books" actions={<ButtonLink to={paths.bookNew}>+ Add Book</ButtonLink>} />
      <ListPanel
        view={view}
        header={<CatalogTabs />}
        columns={COLUMNS}
        getRowKey={(book) => book.id}
        noun="books"
        searchPlaceholder="Search books"
      />
    </>
  )
}
