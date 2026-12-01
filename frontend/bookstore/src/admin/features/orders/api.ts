import { http } from '@/admin/lib/http'
import type {
  FulfillmentStatus,
  FulfillmentUpdate,
  Order,
  OrderDetail,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
} from './types'

/** `customer` vắng mặt ở /admin/users/:id/orders. */
interface OrderRowDto {
  id: string
  code: string
  status: FulfillmentStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  customer?: { userId: string | null; fullName: string | null; email: string }
  recipientName: string
  itemCount: number
  totalAmount: number
  createdAt: string
}

interface OrderDetailDto extends OrderRowDto {
  items: OrderItem[]
  recipientPhone: string
  shipAddressLine: string
  note: string | null
  subtotal: number
  discountAmount: number
  shippingFee: number
  couponCode: string | null
  payment: { transferRef: string | null; gatewayTransactionId: string | null } | null
}

interface OrderHistoryDto {
  id: string
  toStatus: FulfillmentStatus
  actorType: 'user' | 'admin' | 'system'
  actorName: string | null
  note: string | null
  createdAt: string
}

const ACTOR_LABELS = { user: 'Customer', admin: 'Admin', system: 'System' } as const

function toOrder(dto: OrderRowDto): Order {
  return {
    id: dto.id,
    code: dto.code,
    customerId: dto.customer?.userId ?? null,
    customerName: dto.customer?.fullName ?? dto.recipientName,
    customerEmail: dto.customer?.email ?? '',
    placedAt: dto.createdAt,
    itemCount: dto.itemCount,
    total: dto.totalAmount,
    status: dto.status,
    paymentStatus: dto.paymentStatus,
    paymentMethod: dto.paymentMethod,
  }
}

export const ordersApi = {
  async list(): Promise<Order[]> {
    return (await http.all<OrderRowDto>('/admin/orders')).map(toOrder)
  },

  async recent(limit: number): Promise<Order[]> {
    return (await http.get<OrderRowDto[]>('/admin/orders', { limit, sort: 'created_desc' })).map(toOrder)
  },

  async ofCustomer(userId: string): Promise<Order[]> {
    return (await http.all<OrderRowDto>(`/admin/users/${userId}/orders`)).map(toOrder)
  },

  async get(id: string): Promise<OrderDetail> {
    const [dto, history] = await Promise.all([
      http.get<OrderDetailDto>(`/admin/orders/${id}`),
      http.get<OrderHistoryDto[]>(`/admin/orders/${id}/history`),
    ])
    return {
      ...toOrder(dto),
      items: dto.items,
      recipient: { name: dto.recipientName, phone: dto.recipientPhone, address: dto.shipAddressLine },
      customerNote: dto.note,
      subtotal: dto.subtotal,
      discount: dto.discountAmount,
      shippingFee: dto.shippingFee,
      couponCode: dto.couponCode,
      transactionId: dto.payment?.gatewayTransactionId ?? dto.payment?.transferRef ?? null,
      history: history.map((event) => ({
        id: event.id,
        status: event.toStatus,
        actor: event.actorName ?? ACTOR_LABELS[event.actorType],
        note: event.note,
        at: event.createdAt,
      })),
    }
  },

  updateFulfillment: (id: string, { status, note }: FulfillmentUpdate) =>
    http.patch(`/admin/orders/${id}/status`, { status, note: note.trim() || undefined }),
}
