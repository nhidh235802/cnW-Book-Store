import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Customer, CustomerCounts, CustomerInput, CustomerRow, CustomerStatus } from './types'

interface UserDto {
  id: string
  email: string
  fullName: string
  phone: string | null
  avatarUrl: string | null
  status: CustomerStatus
  createdAt: string
}

type PurchaseStats = Pick<CustomerRow, 'orderCount' | 'completedCount' | 'totalSpent' | 'lastOrderAt'>

type CustomerRowDto = UserDto & PurchaseStats

function toCustomer(dto: UserDto): Customer {
  return {
    id: dto.id,
    name: dto.fullName,
    email: dto.email,
    phone: dto.phone,
    avatarUrl: dto.avatarUrl,
    registeredAt: dto.createdAt,
    status: dto.status,
  }
}

const toRow = (dto: CustomerRowDto): CustomerRow => ({
  ...toCustomer(dto),
  orderCount: dto.orderCount,
  completedCount: dto.completedCount,
  totalSpent: dto.totalSpent,
  lastOrderAt: dto.lastOrderAt,
})

export const customersApi = {
  /** Một trang khách hàng kèm số liệu mua hàng: backend tìm kiếm, lọc, sắp xếp và phân trang. */
  async page(state: ListState) {
    const { q, ...paging } = pagingQuery(state)
    const { data, meta } = await http.getPage<CustomerRowDto>('/admin/customers', {
      ...paging,
      // Backend của danh sách người dùng gọi từ khóa là `keyword`.
      keyword: q,
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
    })
    return { data: data.map(toRow), meta }
  },

  async counts(): Promise<CustomerCounts> {
    const { total, ...byStatus } = await http.get<Record<CustomerStatus | 'total', number>>('/admin/customers/stats')
    return { ...byStatus, all: total }
  },

  /** Hồ sơ + số liệu mua hàng của một khách. */
  async get(id: string): Promise<CustomerRow> {
    const [dto, stats] = await Promise.all([
      http.get<UserDto>(`/admin/customers/${id}`),
      http.get<PurchaseStats>(`/admin/users/${id}/stats`),
    ])
    return { ...toCustomer(dto), ...stats }
  },

  update: (id: string, input: CustomerInput) => http.put(`/admin/customers/${id}`, input),

  /** Khóa thu hồi mọi phiên; mở khóa trả về `active` hoặc `unverified`. Lý do được ghi vào nhật ký. */
  setStatus: (id: string, status: 'active' | 'locked', reason: string) =>
    http.patch(`/admin/customers/${id}/status`, { status, reason: reason || undefined }),
}
