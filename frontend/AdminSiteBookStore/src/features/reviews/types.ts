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
}
