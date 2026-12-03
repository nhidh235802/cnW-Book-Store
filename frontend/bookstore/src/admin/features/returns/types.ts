export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'completed'

/** Số yêu cầu theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type ReturnCounts = Record<ReturnStatus | 'all', number>

export interface ReturnRequest {
  id: string
  status: ReturnStatus
  orderId: string
  orderCode: string
  customerId: string
  customerName: string
  customerEmail: string
  reason: string
  orderTotal: number
  subtotal: number
  discount: number
  /** Có sau khi duyệt. */
  refundAmount: number | null
  createdAt: string
  reviewedAt: string | null
}

export interface ReturnItem {
  bookId: string
  title: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface ReturnDetail extends ReturnRequest {
  /** Signed URL, hết hạn sau 30 phút (tải lại trang để lấy mới). */
  imageUrls: string[]
  /** Ảnh không còn trên Storage. */
  missingImages: number
  sealConfirmed: boolean
  adminNote: string | null
  /** Khách điền sau khi được duyệt. */
  bank: { name: string; number: string; holder: string } | null
  refundedAt: string | null
  items: ReturnItem[]
}

export type ReturnDecision = 'approve' | 'reject'
