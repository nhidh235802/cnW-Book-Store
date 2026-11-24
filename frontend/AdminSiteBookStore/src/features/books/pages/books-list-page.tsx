import { useLoaderData } from 'react-router'
import { paths } from '@/app/paths'
import { ListPanel } from '@/components/list/list-panel'
import { byAsc, byDesc, byText, useListView, type ListViewConfig } from '@/components/list/use-list-view'
import { StatusBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import type { Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { TONE_TEXT_CLASSES } from '@/components/ui/styles'
import { formatCurrency } from '@/lib/format'
import { BookCover } from '../components/book-cover'
import { CatalogTabs } from '../components/catalog-tabs'
import { PUBLICATION_STATUS, STOCK_LEVEL, stockLevel } from '../constants'
import type { booksListLoader } from '../loaders'
import type { BookRow } from '../types'

const LIST_CONFIG: ListViewConfig<BookRow> = {
  searchText: (book) => `${book.title} ${book.authorName} ${book.id} ${book.categoryName}`,
  filters: [
    { value: 'all', label: 'All statuses' },
    { value: 'published', label: 'Published', predicate: (book) => book.status === 'published' },
    { value: 'draft', label: 'Draft', predicate: (book) => book.status === 'draft' },
  ],
  sorts: [
    { value: 'updated', label: 'Recently updated', compare: byDesc((book) => book.updatedAt) },
    { value: 'title', label: 'Title A–Z', compare: byText((book) => book.title) },
    { value: 'price', label: 'Price: low to high', compare: byAsc((book) => book.price) },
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
          <div className="mt-0.5 text-xs text-ink-muted">
            {book.authorName} · {book.id}
          </div>
        </div>
      </div>
    ),
  },
  { key: 'category', header: 'Category', render: (book) => book.categoryName },
  { key: 'price', header: 'Price', align: 'right', render: (book) => formatCurrency(book.price) },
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
