import { Dialog } from '@/admin/components/ui/dialog'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { formatDate } from '@/admin/lib/format'
import type { Review } from '../types'

interface ReviewDialogProps {
  /** null = đóng */
  review: Review | null
  onClose: () => void
}

/** "Review details" – chỉ xem nội dung đánh giá. */
export function ReviewDialog({ review, onClose }: ReviewDialogProps) {
  return (
    <Dialog open={review !== null} title="Review details" size="sm" onClose={onClose}>
      {review && <ReviewDetails review={review} />}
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

function ReviewDetails({ review }: { review: Review }) {
  return (
    <div className="space-y-5 pb-6">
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
        <DetailItem label="Email">{review.customerEmail}</DetailItem>
        <p className="text-[13px] text-ink-muted">{formatDate(review.createdAt)}</p>
      </dl>
    </div>
  )
}
