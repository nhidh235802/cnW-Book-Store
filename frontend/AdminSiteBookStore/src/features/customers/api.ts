import { orderTotal } from '@/features/orders/constants'
import type { Order } from '@/features/orders/types'
import { db } from '@/mocks/db'
import type { Customer, CustomerDetail, CustomerRow } from './types'

/** Đơn của một khách, mới nhất trước. */
function ordersOf(customerId: string, orders: Order[]): Order[] {
  return orders.filter((order) => order.customerId === customerId).sort((a, b) => b.placedAt.localeCompare(a.placedAt))
}

/** Gộp số liệu đơn hàng vào khách hàng (tổng chi tiêu bỏ qua đơn đã hủy). */
function toRow(customer: Customer, customerOrders: Order[]): CustomerRow {
  const spent = customerOrders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + orderTotal(order), 0)

  return {
    ...customer,
    orderCount: customerOrders.length,
    totalSpent: spent,
    lastOrderAt: customerOrders[0]?.placedAt ?? null,
  }
}

export const customersApi = {
  async list(): Promise<CustomerRow[]> {
    const [customers, orders] = await Promise.all([db.customers.list(), db.orders.list()])
    return customers.map((customer) => toRow(customer, ordersOf(customer.id, orders)))
  },

  async get(id: string): Promise<CustomerDetail> {
    const [customer, orders] = await Promise.all([db.customers.get(id), db.orders.list()])
    const customerOrders = ordersOf(id, orders)
    return { ...toRow(customer, customerOrders), orders: customerOrders }
  },
}
