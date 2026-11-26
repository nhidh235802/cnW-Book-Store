import { db } from '@/mocks/db'
import type { FulfillmentUpdate, Order } from './types'

export const ordersApi = {
  async list(): Promise<Order[]> {
    return db.orders.list()
  },

  async get(id: string): Promise<Order> {
    return db.orders.get(id)
  },

  async updateFulfillment(id: string, update: FulfillmentUpdate) {
    return db.orders.update(id, update)
  },
}
