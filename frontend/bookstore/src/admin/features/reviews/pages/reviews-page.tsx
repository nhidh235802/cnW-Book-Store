import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatDate } from '@/admin/lib/format'
import { ReviewDialog } from '../components/review-dialog'
import { REVIEW_STATUS } from '../constants'
import { RATING_OPTIONS, REVIEW_LIST, REVIEW_SORTS, REVIEW_TABS } from '../list'
import type { reviewsLoader } from '../loaders'
import type { Review } from '../types'

export function ReviewsPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof reviewsLoader>()
  const [selected, setSelected] = useState<Review | null>(null)

  const columns: Column<Review>[] = [
    { key: 'title', header: 'Review', render: (review) => review.title },
    { key: 'book', header: 'Book', className: 'max-w-40', render: (review) => review.bookTitle },
    { key: 'customer', header: 'Customer', render: (review) => review.customerName },
    { key: 'rating', header: 'Rating', render: (review) => `${review.rating} / 5` },
    { key: 'date', header: 'Date', render: (review) => formatDate(review.createdAt) },
    {
      key: 'status',
      header: 'Status',
      render: (review) => <StatusBadge status={review.status} config={REVIEW_STATUS} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (review) => (
        <Button variant="subtle" size="sm" onClick={() => setSelected(review)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Reviews" />
      <ServerListPanel
        state={state}
        spec={REVIEW_LIST}
        rows={rows}
        total={meta.total}
        tabs={REVIEW_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={columns}
        getRowKey={(review) => review.id}
        noun="reviews"
        searchPlaceholder="Search by title, book, customer or email"
        sorts={REVIEW_SORTS}
        filters={[{ key: 'rating', label: 'Rating', options: RATING_OPTIONS }]}
      />
      <ReviewDialog review={selected} onClose={() => setSelected(null)} />
    </>
  )
}
