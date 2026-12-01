import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byAsc, byDesc, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatDate } from '@/admin/lib/format'
import { ReviewDialog } from '../components/review-dialog'
import { REVIEW_STATUS } from '../constants'
import type { reviewsLoader } from '../loaders'
import type { Review } from '../types'

const RATING_FILTERS = [5, 4, 3, 2, 1].map((stars) => ({
  value: String(stars),
  label: `${stars} star${stars > 1 ? 's' : ''}`,
  predicate: (review: Review) => review.rating === stars,
}))

const LIST_CONFIG: ListViewConfig<Review> = {
  searchText: (review) => `${review.title} ${review.bookTitle} ${review.customerName} ${review.customerEmail}`,
  tabs: [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending', predicate: (review) => review.status === 'pending' },
    { value: 'approved', label: 'Approved', predicate: (review) => review.status === 'approved' },
    { value: 'rejected', label: 'Rejected', predicate: (review) => review.status === 'rejected' },
  ],
  filters: [{ value: 'all', label: 'All ratings' }, ...RATING_FILTERS],
  sorts: [
    { value: 'newest', label: 'Newest first', compare: byDesc((review) => review.createdAt) },
    { value: 'rating-desc', label: 'Highest rating', compare: byDesc((review) => review.rating) },
    { value: 'rating-asc', label: 'Lowest rating', compare: byAsc((review) => review.rating) },
  ],
}

export function ReviewsPage() {
  const { reviews } = useLoaderData<typeof reviewsLoader>()
  const view = useListView(reviews, LIST_CONFIG)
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
      <ListPanel
        view={view}
        showTabCounts
        columns={columns}
        getRowKey={(review) => review.id}
        noun="reviews"
        searchPlaceholder="Search reviews"
      />
      <ReviewDialog review={selected} onClose={() => setSelected(null)} />
    </>
  )
}
