import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Review } from './types'

interface ReviewDto {
  id: string
  rating: number
  title: string | null
  content: string | null
  imageUrls: string[] | null
  isVerifiedPurchase: boolean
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
    imageUrls: dto.imageUrls ?? [],
  }
}

export const reviewsApi = {
  /** Một trang đánh giá (chỉ đọc): backend tìm kiếm, lọc số sao, sắp xếp và phân trang. */
  async page(state: ListState) {
    const rating = Number(state.filters.rating)
    const { data, meta } = await http.getPage<ReviewDto>('/admin/reviews', {
      ...pagingQuery(state),
      sort: state.sort,
      rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    })
    return { data: data.map(toReview), meta }
  },
}
