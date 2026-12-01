import { http } from '@/admin/lib/http'
import type { Review, ReviewStatus } from './types'

interface ReviewDto {
  id: string
  rating: number
  title: string | null
  content: string | null
  isVerifiedPurchase: boolean
  status: ReviewStatus
  rejectReason: string | null
  book: { title: string }
  user: { fullName: string; email: string }
  createdAt: string
}

function toReview(dto: ReviewDto): Review {
  return {
    id: dto.id,
    title: dto.title ?? '(No title)',
    body: dto.content ?? '',
    bookTitle: dto.book.title,
    customerName: dto.user.fullName,
    customerEmail: dto.user.email,
    isVerifiedPurchase: dto.isVerifiedPurchase,
    rating: dto.rating,
    createdAt: dto.createdAt,
    status: dto.status,
    rejectReason: dto.rejectReason,
  }
}

export const reviewsApi = {
  async list(): Promise<Review[]> {
    return (await http.all<ReviewDto>('/admin/reviews')).map(toReview)
  },

  approve: (id: string) => http.patch(`/admin/reviews/${id}/status`, { status: 'approved' }),

  /** Lý do bắt buộc – được gửi email cho người viết. */
  reject: (id: string, rejectReason: string) =>
    http.patch(`/admin/reviews/${id}/status`, { status: 'rejected', rejectReason }),
}
