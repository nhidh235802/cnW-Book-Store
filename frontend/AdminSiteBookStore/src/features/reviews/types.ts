export type ReviewStatus = 'pending' | 'published' | 'hidden'

export interface Review {
  id: string
  title: string
  body: string
  bookId: string
  bookTitle: string
  customerName: string
  /** 1 – 5 */
  rating: number
  /** ISO date "YYYY-MM-DD" */
  createdAt: string
  status: ReviewStatus
}
