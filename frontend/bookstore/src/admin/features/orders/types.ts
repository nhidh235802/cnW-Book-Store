export type FulfillmentStatus =
  | 'pending_payment'
  | 'pending_confirmation'
  | 'confirmed'
  | 'shipping'
  | 'delivery_refused'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'returned'

/** Các trạng thái admin được tự chuyển tới; còn lại do hệ thống hoặc luồng trả hàng. */
export type AdminTargetStatus = 'confirmed' | 'shipping' | 'delivered' | 'delivery_refused' | 'completed'

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'expired' | 'refunded'

export type PaymentMethod = 'cod' | 'banking'

/** Số đơn theo từng trạng thái, thêm tổng ở `all`. */
export type OrderCounts = Record<FulfillmentStatus | 'all', number>

/** Một dòng trong bảng đơn hàng. */
export interface Order {
  id: string
  /** Mã đơn hiển thị, vd. "DH261112000001" */
  code: string
  /** null = khách vãng lai */
  customerId: string | null
  customerName: string
  customerEmail: string
  /** Thời điểm ISO */
  placedAt: string
  /** Tổng số cuốn. */
  itemCount: number
  total: number
  status: FulfillmentStatus
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
}

export interface OrderItem {
  bookId: string
  title: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface OrderEvent {
  id: string
  /** null = lúc tạo đơn. */
  from: FulfillmentStatus | null
  status: FulfillmentStatus
  /** Tên người thao tác, hoặc "Customer" / "System". */
  actor: string
  note: string | null
  at: string
}

export interface OrderDetail extends Order {
  items: OrderItem[]
  recipient: { name: string; phone: string; address: string }
  /** Ghi chú của khách khi đặt hàng. */
  customerNote: string | null
  subtotal: number
  discount: number
  shippingFee: number
  couponCode: string | null
  payment: OrderPayment | null
  returnRequest: OrderReturn | null
  /** Các mốc đã xảy ra, theo thứ tự thời gian. */
  milestones: { label: string; at: string }[]
  history: OrderEvent[]
}

export interface OrderPayment {
  amount: number
  /** Chỉ banking: nội dung chuyển khoản, ảnh QR và hạn trả. */
  transferRef: string | null
  qrCodeUrl: string | null
  expiresAt: string | null
  paidAt: string | null
  transactionId: string | null
}

export interface OrderReturn {
  id: string
  status: 'requested' | 'approved' | 'rejected' | 'completed'
  refundAmount: number | null
  createdAt: string
}

export interface FulfillmentUpdate {
  status: AdminTargetStatus
  note: string
}
