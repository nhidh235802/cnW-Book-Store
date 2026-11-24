import { db } from '@/mocks/db'
import type { Review, ReviewStatus } from './types'

export const reviewsApi = {
  async list(): Promise<Review[]> {
    return db.reviews.list()
  },

  /** Kiểm duyệt: publish hoặc ẩn một review. */
  async setStatus(id: string, status: ReviewStatus) {
    return db.reviews.update(id, { status })
  },
}
