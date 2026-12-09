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
  imageUrls: string[]
}
