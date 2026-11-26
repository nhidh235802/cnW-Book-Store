export type FulfillmentStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'

export type PaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded'

export interface OrderItem {
  bookId: string
  title: string
  author: string
  unitPrice: number
  quantity: number
}

export interface ShippingAddress {
  name: string
  phone: string
  street: string
  city: string
  postalCode: string
  country: string
}

export interface Order {
  /** Mã đơn, vd. "ORD-2026-001" */
  id: string
  customerId: string
  customerName: string
  customerEmail: string
  customerPhone: string
  /** ISO date "YYYY-MM-DD" */
  placedAt: string
  items: OrderItem[]
  status: FulfillmentStatus
  paymentStatus: PaymentStatus
  paymentMethod: string
  transactionId: string
  shippingAddress: ShippingAddress
  internalNote: string
}

export interface FulfillmentUpdate {
  status: FulfillmentStatus
  internalNote: string
}
