import { useState } from 'react'
import { useLoaderData, useLocation } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import type { Column } from '@/admin/components/ui/data-table'
import { FormError } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { formatDate } from '@/admin/lib/format'
import { reviewsApi, type BulkResult } from '../api'
import { BulkRejectDialog } from '../components/bulk-reject-dialog'
import { ReviewDialog } from '../components/review-dialog'
import { REVIEW_STATUS } from '../constants'
import { RATING_OPTIONS, REVIEW_LIST, REVIEW_SORTS, REVIEW_TABS } from '../list'
import type { reviewsLoader } from '../loaders'
import type { Review } from '../types'

const NO_SELECTION: ReadonlySet<string> = new Set()

interface BulkOutcome extends BulkResult {
  done: string
}

export function ReviewsPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof reviewsLoader>()
  const { search } = useLocation()
  const [viewing, setViewing] = useState<Review | null>(null)

  // Lựa chọn gắn với URL hiện tại: đổi tab/trang/bộ lọc thì tự bỏ chọn.
  const [selection, setSelection] = useState<{ search: string; ids: ReadonlySet<string> }>({
    search,
    ids: NO_SELECTION,
  })
  const selected = selection.search === search ? selection.ids : NO_SELECTION
  const chosen = rows.filter((review) => selected.has(review.id))
  // Chỉ gửi những dòng thực sự đổi trạng thái (backend từ chối đặt lại trạng thái đang có).
  const approvable = chosen.filter((review) => review.status !== 'approved').map((review) => review.id)
  const rejectable = chosen.filter((review) => review.status !== 'rejected').map((review) => review.id)

  const [outcome, setOutcome] = useState<BulkOutcome | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const bulk = useAction(
    async (action: 'approve' | 'reject', ids: string[], reason?: string) => {
      const result = await reviewsApi.bulk(action, ids, reason)
      setOutcome({ ...result, done: action === 'approve' ? 'approved' : 'rejected' })
    },
    { refreshOnError: true },
  )

  async function runBulk(action: 'approve' | 'reject', ids: string[], reason?: string) {
    setOutcome(null)
    if (!(await bulk.run(action, ids, reason))) return false
    setSelection({ search, ids: NO_SELECTION })
    return true
  }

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
        <Button variant="subtle" size="sm" onClick={() => setViewing(review)}>
          View
        </Button>
      ),
    },
  ]

  const toolbar = (
    <>
      {chosen.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="flex flex-wrap items-center gap-2 border-y border-line bg-brand-50 px-6 py-2.5"
        >
          <span className="mr-2 text-sm font-medium text-ink">{chosen.length} selected</span>
          <Button
            variant="secondary"
            size="sm"
            disabled={bulk.pending || approvable.length === 0}
            onClick={() => runBulk('approve', approvable)}
          >
            Approve
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={bulk.pending || rejectable.length === 0}
            onClick={() => {
              bulk.resetError()
              setRejecting(true)
            }}
          >
            Reject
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
      {((bulk.error && !rejecting) || outcome) && (
        <div className="space-y-2 px-6 py-3">
          <FormError message={rejecting ? null : bulk.error} />
          {outcome && <BulkSummary outcome={outcome} />}
        </div>
      )}
    </>
  )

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
        toolbar={toolbar}
        selection={{ selected, onChange: (ids) => setSelection({ search, ids }) }}
      />
      <ReviewDialog review={viewing} onClose={() => setViewing(null)} />
      <BulkRejectDialog
        open={rejecting}
        count={rejectable.length}
        pending={bulk.pending}
        error={bulk.error}
        onClose={() => setRejecting(false)}
        onReject={async (reason) => {
          if (await runBulk('reject', rejectable, reason)) setRejecting(false)
        }}
      />
    </>
  )
}

/** "2 reviews approved." + lý do các dòng lỗi (vd. người khác vừa xử lý). */
function BulkSummary({ outcome }: { outcome: BulkOutcome }) {
  const { succeeded, failed, done } = outcome
  return (
    <div role="status" className="text-sm text-ink-soft">
      {succeeded > 0 && (
        <p>
          {succeeded} review{succeeded === 1 ? '' : 's'} {done}.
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
