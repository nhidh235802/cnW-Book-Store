export type MessageStatus = 'new' | 'in_progress' | 'replied' | 'closed'

/** Số tin theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type MessageCounts = Record<MessageStatus | 'all', number>

export interface ContactMessage {
  id: string
  /** null = gửi khi chưa đăng nhập: không xem được phản hồi trong cửa hàng. */
  userId: string | null
  name: string
  email: string
  phone: string | null
  subject: string
  message: string
  status: MessageStatus
  adminReply: string | null
  repliedAt: string | null
  createdAt: string
}
