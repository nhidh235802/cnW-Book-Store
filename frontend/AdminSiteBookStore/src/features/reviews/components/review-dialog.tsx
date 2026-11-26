import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { DetailItem } from '@/components/ui/detail-item'
import { FormError } from '@/components/ui/form'
import { TONE_TEXT_CLASSES } from '@/components/ui/styles'
import { useAction } from '@/hooks/use-action'
import { formatDate } from '@/lib/format'
import { reviewsApi } from '../api'
import { REVIEW_STATUS } from '../constants'
import type { Review, ReviewStatus } from '../types'

interface ReviewDialogProps {
  /** null = đóng */
  review: Review | null
  onClose: () => void
}

/** "Review details" – xem nội dung và kiểm duyệt (Publish / Hide). */
export function ReviewDialog({ review, onClose }: ReviewDialogProps) {
  return (
    <Dialog open={review !== null} title="Review details" size="sm" onClose={onClose}>
      {review && <ReviewModeration review={review} onClose={onClose} />}
    </Dialog>
  )
}

function ReviewModeration({ review, onClose }: { review: Review; onClose: () => void }) {
  const moderate = useAction(reviewsApi.setStatus)
  const status = REVIEW_STATUS[review.status]

  async function setStatus(next: ReviewStatus) {
    if (await moderate.run(review.id, next)) onClose()
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold">{review.title}</h3>
        <p className="mt-3 text-sm leading-6 text-ink-soft">{review.body}</p>
      </div>

      <dl className="space-y-4">
        <DetailItem label="Book">
          {review.bookTitle} · SKU: {review.bookId}
        </DetailItem>
        <div className="grid grid-cols-2 items-end gap-4">
          <DetailItem label="Customer">{review.customerName}</DetailItem>
          <dd className="font-semibold text-brand-600">{review.rating} / 5</dd>
        </div>
        <div className="grid grid-cols-2 gap-4 text-[13px]">
          <span className="text-ink-muted">{formatDate(review.createdAt)}</span>
          <span className={TONE_TEXT_CLASSES[status.tone]}>{status.label}</span>
        </div>
      </dl>

      <FormError message={moderate.error} />

      <div className="flex justify-end gap-3 pb-6">
        <Button
          variant="secondary"
          className="min-w-28"
          disabled={moderate.pending || review.status === 'hidden'}
          onClick={() => setStatus('hidden')}
        >
          Hide
        </Button>
        <Button
          className="min-w-36"
          disabled={moderate.pending || review.status === 'published'}
          onClick={() => setStatus('published')}
        >
          Publish
        </Button>
      </div>
    </div>
  )
}
