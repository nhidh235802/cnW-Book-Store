import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Review, ReviewCounts, ReviewStatus } from './types'

interface ReviewDto {
  id: string
  rating: number
  title: string | null
  content: string | null
  imageUrls: string[] | null
  isVerifiedPurchase: boolean
  status: ReviewStatus
  rejectReason: string | null
  book: { title: string }
  user: { fullName: string; email: string }
  reviewedByName: string | null
  reviewedAt: string | null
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
    imageUrls: dto.imageUrls ?? [],
    reviewedByName: dto.reviewedByName,
    reviewedAt: dto.reviewedAt,
  }
}

export interface BulkResult {
  succeeded: number
  failed: { id: string; reason: string }[]
}

export const reviewsApi = {
  /** Một trang đánh giá: backend tìm kiếm, lọc trạng thái/số sao, sắp xếp và phân trang. */
  async page(state: ListState) {
    const rating = Number(state.filters.rating)
    const { data, meta } = await http.getPage<ReviewDto>('/admin/reviews', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
      rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    })
    return { data: data.map(toReview), meta }
  },

  async counts(): Promise<ReviewCounts> {
    const { total, ...byStatus } = await http.get<Record<ReviewStatus | 'total', number>>('/admin/reviews/stats')
    return { ...byStatus, all: total }
  },

  approve: (id: string) => http.patch(`/admin/reviews/${id}/status`, { status: 'approved' }),

  /** Lý do bắt buộc – được gửi email cho người viết. */
  reject: (id: string, rejectReason: string) =>
    http.patch(`/admin/reviews/${id}/status`, { status: 'rejected', rejectReason }),

  /** Một lý do chung cho mọi review bị từ chối; mỗi người viết nhận một email. */
  bulk: (action: 'approve' | 'reject', ids: string[], rejectReason?: string) =>
    http.post<BulkResult>('/admin/reviews/bulk-action', { action, ids, rejectReason }),
}
