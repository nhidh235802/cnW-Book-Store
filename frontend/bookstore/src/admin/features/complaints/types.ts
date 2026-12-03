import type { FulfillmentStatus } from '@/admin/features/orders/types'

export type ComplaintStatus = 'new' | 'in_progress' | 'resolved' | 'rejected'
export type ComplaintType = 'order' | 'product' | 'payment' | 'service' | 'other'
/** Trạng thái admin được chuyển tới. */
export type ComplaintTarget = Exclude<ComplaintStatus, 'new'>

/** Số khiếu nại theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type ComplaintCounts = Record<ComplaintStatus | 'all', number>

export interface Complaint {
  id: string
  code: string
  type: ComplaintType
  subject: string
  status: ComplaintStatus
  customerId: string
  customerName: string
  customerEmail: string
  orderCode: string | null
  createdAt: string
}

export interface ComplaintDetail extends Complaint {
  content: string
  /** Signed URL, hết hạn sau 30 phút (tải lại trang để lấy mới). */
  imageUrls: string[]
  /** Ảnh không còn trên Storage. */
  missingImages: number
  /** Phản hồi duy nhất của shop, gửi email khi đóng khiếu nại. */
  reply: string | null
  resolvedAt: string | null
  order: { id: string; code: string; status: FulfillmentStatus } | null
}
