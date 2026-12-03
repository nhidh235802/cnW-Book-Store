export type ReviewStatus = 'pending' | 'approved' | 'rejected'

export interface Review {
  id: string
  title: string
  body: string
  bookTitle: string
  customerName: string
  customerEmail: string
  isVerifiedPurchase: boolean
  /** 1 – 5 */
  rating: number
  createdAt: string
  status: ReviewStatus
  rejectReason: string | null
  imageUrls: string[]
  /** Admin đã duyệt/từ chối; null khi còn chờ. */
  reviewedByName: string | null
  reviewedAt: string | null
}

/** Số đánh giá theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type ReviewCounts = Record<ReviewStatus | 'all', number>
