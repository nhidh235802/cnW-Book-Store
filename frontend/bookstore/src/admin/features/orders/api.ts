import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import { addDays, today } from '@/admin/lib/format'
import { ORDER_DATE_DAYS } from './list'
import type {
  FulfillmentStatus,
  FulfillmentUpdate,
  Order,
  OrderCounts,
  OrderDetail,
  OrderItem,
  OrderReturn,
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
  payment: {
    amount: number
    transferRef: string | null
    qrCodeUrl: string | null
    expiresAt: string | null
    paidAt: string | null
    gatewayTransactionId: string | null
  } | null
  returnRequest: OrderReturn | null
  paidAt: string | null
  confirmedAt: string | null
  shippedAt: string | null
  refusedAt: string | null
  deliveredAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  returnedAt: string | null
}

/** Cột mốc thời gian của đơn và nhãn hiển thị. */
const MILESTONES = [
  ['createdAt', 'Placed'],
  ['paidAt', 'Paid'],
  ['confirmedAt', 'Confirmed'],
  ['shippedAt', 'Shipped'],
  ['refusedAt', 'Delivery refused'],
  ['deliveredAt', 'Delivered'],
  ['completedAt', 'Completed'],
  ['cancelledAt', 'Cancelled'],
  ['returnedAt', 'Returned'],
] as const

interface OrderHistoryDto {
  id: string
  fromStatus: FulfillmentStatus | null
  toStatus: FulfillmentStatus
  actorType: 'user' | 'admin' | 'system'
  actorName: string | null
  note: string | null
  createdAt: string
}

const ACTOR_LABELS = { user: 'Customer', admin: 'Admin', system: 'System' } as const

/**
 * Đơn guest không có tên khách (chỉ có tên người nhận, hiện ở mục giao hàng) → ghi "Guest".
 * `/admin/users/:id/orders` không trả `customer`; ở đó cột khách hàng không được dùng.
 */
function customerName({ customer, recipientName }: OrderRowDto): string {
  if (!customer) return recipientName
  return customer.userId === null ? 'Guest' : (customer.fullName ?? recipientName)
}

function toOrder(dto: OrderRowDto): Order {
  return {
    id: dto.id,
    code: dto.code,
    customerId: dto.customer?.userId ?? null,
    customerName: customerName(dto),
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
  /** Một trang đơn: backend tìm kiếm, lọc trạng thái/thanh toán/ngày, sắp xếp và phân trang. */
  async page(state: ListState) {
    const days = ORDER_DATE_DAYS[state.filters.date]
    const { data, meta } = await http.getPage<OrderRowDto>('/admin/orders', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
      paymentMethod: state.filters.method === 'cod' || state.filters.method === 'banking' ? state.filters.method : undefined,
      // "Last N days" tính cả hôm nay (giờ VN), giống khoảng ngày của Dashboard.
      from: days ? addDays(today(), 1 - days) : undefined,
    })
    return { data: data.map(toOrder), meta }
  },

  /** Số đơn theo từng trạng thái (đủ 9) cho các tab. */
  async statusCounts(): Promise<OrderCounts> {
    const { counts, total } = await http.get<{ counts: Record<FulfillmentStatus, number>; total: number }>(
      '/admin/orders/status-counts',
    )
    return { ...counts, all: total }
  },

  async recent(limit: number): Promise<Order[]> {
    return (await http.get<OrderRowDto[]>('/admin/orders', { limit, sort: 'created_desc' })).map(toOrder)
  },

  /** Một trang lịch sử đơn của khách, mới nhất trước. */
  async pageOfCustomer(userId: string, page: number, limit: number) {
    const { data, meta } = await http.getPage<OrderRowDto>(`/admin/users/${userId}/orders`, { page, limit })
    return { data: data.map(toOrder), meta }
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
      payment: dto.payment && {
        amount: dto.payment.amount,
        transferRef: dto.payment.transferRef,
        qrCodeUrl: dto.payment.qrCodeUrl,
        expiresAt: dto.payment.expiresAt,
        paidAt: dto.payment.paidAt,
        transactionId: dto.payment.gatewayTransactionId,
      },
      returnRequest: dto.returnRequest,
      milestones: MILESTONES.flatMap(([key, label]) => {
        const at = dto[key]
        return at ? [{ label, at }] : []
      }).sort((a, b) => a.at.localeCompare(b.at)),
      history: history.map((event) => ({
        id: event.id,
        from: event.fromStatus,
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
