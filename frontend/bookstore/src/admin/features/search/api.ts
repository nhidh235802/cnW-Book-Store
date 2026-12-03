import { paths } from '@/admin/app/paths'
import { CUSTOMER_STATUS } from '@/admin/features/customers/constants'
import type { CustomerStatus } from '@/admin/features/customers/types'
import { FULFILLMENT_STATUS } from '@/admin/features/orders/constants'
import type { FulfillmentStatus } from '@/admin/features/orders/types'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { http } from '@/admin/lib/http'
import type { SearchGroup } from './types'

/** Backend từ chối từ khóa ngắn hơn (sau khi bỏ khoảng trắng đầu/cuối). */
export const MIN_SEARCH_LENGTH = 2

interface SearchDto {
  books: { id: string; title: string; stock: number; authors: string[] }[]
  orders: { id: string; code: string; status: FulfillmentStatus; totalAmount: number; recipientName: string }[]
  users: { id: string; fullName: string; email: string; status: CustomerStatus }[]
}

export const searchApi = {
  /** Tối đa 5 kết quả mỗi nhóm; nhóm rỗng bị bỏ. */
  async search(q: string): Promise<SearchGroup[]> {
    const { books, orders, users } = await http.get<SearchDto>('/admin/search', { q })
    const groups: SearchGroup[] = [
      {
        label: 'Books',
        hits: books.map((book) => ({
          id: book.id,
          to: paths.bookEdit(book.id),
          title: book.title,
          detail: book.authors.join(', ') || 'No author',
          note: `${formatNumber(book.stock)} in stock`,
        })),
      },
      {
        label: 'Orders',
        hits: orders.map((order) => ({
          id: order.id,
          to: paths.order(order.id),
          title: order.code,
          detail: `${order.recipientName} · ${formatCurrency(order.totalAmount)}`,
          note: FULFILLMENT_STATUS[order.status].label,
        })),
      },
      {
        label: 'Customers',
        hits: users.map((user) => ({
          id: user.id,
          to: paths.customer(user.id),
          title: user.fullName,
          detail: user.email,
          note: CUSTOMER_STATUS[user.status].label,
        })),
      },
    ]
    return groups.filter((group) => group.hits.length > 0)
  },
}
