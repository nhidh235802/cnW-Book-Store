import { http } from '@/admin/lib/http'
import { ordersApi } from '@/admin/features/orders/api'
import type { Order } from '@/admin/features/orders/types'
import type { Customer, CustomerDetail, CustomerRow, CustomerStatus } from './types'

interface UserDto {
  id: string
  email: string
  fullName: string
  phone: string | null
  status: CustomerStatus
  createdAt: string
}

type CustomerStats = Pick<CustomerRow, 'orderCount' | 'completedCount' | 'totalSpent' | 'lastOrderAt'>

function toCustomer(dto: UserDto): Customer {
  return {
    id: dto.id,
    name: dto.fullName,
    email: dto.email,
    phone: dto.phone,
    registeredAt: dto.createdAt,
    status: dto.status,
  }
}

/** Cùng cách tính với GET /admin/users/:id/stats (chi tiêu chỉ tính đơn completed). */
function statsOf(orders: Order[]): CustomerStats {
  const completed = orders.filter((order) => order.status === 'completed')
  return {
    orderCount: orders.length,
    completedCount: completed.length,
    totalSpent: completed.reduce((sum, order) => sum + order.total, 0),
    lastOrderAt: orders.reduce<string | null>(
      (latest, order) => (latest === null || order.placedAt > latest ? order.placedAt : latest),
      null,
    ),
  }
}

export const customersApi = {
  /** Danh sách khách không kèm số liệu, nên gộp từ danh sách đơn thay vì gọi /stats cho từng khách. */
  async list(): Promise<CustomerRow[]> {
    const [customers, orders] = await Promise.all([http.all<UserDto>('/admin/customers'), ordersApi.list()])
    const byCustomer = new Map<string, Order[]>()
    for (const order of orders) {
      if (order.customerId === null) continue // khách vãng lai
      byCustomer.set(order.customerId, [...(byCustomer.get(order.customerId) ?? []), order])
    }
    return customers.map((dto) => ({ ...toCustomer(dto), ...statsOf(byCustomer.get(dto.id) ?? []) }))
  },

  async get(id: string): Promise<CustomerDetail> {
    const [dto, stats, orders] = await Promise.all([
      http.get<UserDto>(`/admin/customers/${id}`),
      http.get<CustomerStats>(`/admin/users/${id}/stats`),
      ordersApi.ofCustomer(id),
    ])
    return { ...toCustomer(dto), ...stats, orders }
  },
}
