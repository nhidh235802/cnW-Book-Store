import { useState } from 'react'
import { Button } from '@/admin/components/ui/button'
import { Dialog } from '@/admin/components/ui/dialog'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { Field, FormError, Textarea } from '@/admin/components/ui/form'
import { TONE_TEXT_CLASSES } from '@/admin/components/ui/styles'
import { useAction } from '@/admin/hooks/use-action'
import { formatDate } from '@/admin/lib/format'
import { reviewsApi } from '../api'
import { REVIEW_STATUS } from '../constants'
import type { Review } from '../types'

interface ReviewDialogProps {
  /** null = đóng */
  review: Review | null
  onClose: () => void
}

/** "Review details" – xem nội dung và kiểm duyệt (Approve / Reject). */
export function ReviewDialog({ review, onClose }: ReviewDialogProps) {
  return (
    <Dialog open={review !== null} title="Review details" size="sm" onClose={onClose}>
      {review && <ReviewModeration review={review} onClose={onClose} />}
    </Dialog>
  )
}

/** Ảnh người viết đính kèm; bấm để mở bản đầy đủ ở tab mới. */
function ReviewImages({ urls }: { urls: string[] }) {
  // Chỉ nhận http(s): đường dẫn do người dùng gửi lên, không được thành link `javascript:` hay `data:`.
  const safe = urls.filter((url) => /^https?:\/\//i.test(url))
  return (
    <ul aria-label="Review images" className="flex flex-wrap gap-2">
      {safe.map((url, index) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh người dùng tải lên, kích thước không biết trước */}
            <img
              src={url}
              alt={`Review image ${index + 1}`}
              className="size-20 rounded-md border border-line object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  )
}

function ReviewModeration({ review, onClose }: { review: Review; onClose: () => void }) {
  const approve = useAction(reviewsApi.approve, { refreshOnError: true })
  const reject = useAction(reviewsApi.reject, { refreshOnError: true })
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string>()
  const pending = approve.pending || reject.pending
  const status = REVIEW_STATUS[review.status]

  async function handleApprove() {
    reject.resetError()
    if (await approve.run(review.id)) onClose()
  }

  async function handleReject() {
    if (!reason.trim()) {
      setReasonError('Enter a reason to reject this review.')
      return
    }
    setReasonError(undefined)
    approve.resetError()
    if (await reject.run(review.id, reason.trim())) onClose()
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold">{review.title}</h3>
        <p className="mt-3 text-sm leading-6 whitespace-pre-line text-ink-soft">{review.body}</p>
      </div>

      {review.imageUrls.length > 0 && <ReviewImages urls={review.imageUrls} />}

      <dl className="space-y-4">
        <DetailItem label="Book">{review.bookTitle}</DetailItem>
        <div className="grid grid-cols-2 items-end gap-4">
          <DetailItem label={review.isVerifiedPurchase ? 'Customer · Verified purchase' : 'Customer'}>
            {review.customerName}
          </DetailItem>
          <dd className="font-semibold text-brand-600">{review.rating} / 5</dd>
        </div>
        <div className="grid grid-cols-2 gap-4 text-[13px]">
          <span className="text-ink-muted">{formatDate(review.createdAt)}</span>
          <span className={TONE_TEXT_CLASSES[status.tone]}>{status.label}</span>
        </div>
        {review.reviewedAt && (
          <DetailItem label="Reviewed by">
            {review.reviewedByName ?? '—'} · {formatDate(review.reviewedAt)}
          </DetailItem>
        )}
      </dl>

      {review.status === 'rejected' ? (
        <DetailItem label="Reject reason">{review.rejectReason ?? '—'}</DetailItem>
      ) : (
        <Field label="Reject reason" error={reasonError} hint="Required to reject. Emailed to the customer.">
          <Textarea rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      )}

      <FormError message={approve.error ?? reject.error} />

      <div className="flex justify-end gap-3 pb-6">
        <Button
          variant="secondary"
          className="min-w-28"
          disabled={pending || review.status === 'rejected'}
          onClick={handleReject}
        >
          Reject
        </Button>
        <Button className="min-w-36" disabled={pending || review.status === 'approved'} onClick={handleApprove}>
          Approve
        </Button>
      </div>
    </div>
  )
}
