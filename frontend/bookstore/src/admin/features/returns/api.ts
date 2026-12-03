import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { ReturnCounts, ReturnDecision, ReturnDetail, ReturnItem, ReturnRequest, ReturnStatus } from './types'

interface ReturnRowDto {
  id: string
  status: ReturnStatus
  reason: string
  refundAmount: number | null
  sealConfirmed: boolean
  createdAt: string
  reviewedAt: string | null
  order: { id: string; code: string; totalAmount: number; subtotal: number; discountAmount: number }
  user: { id: string; fullName: string; email: string }
}

interface ReturnDetailDto extends ReturnRowDto {
  imageUrls: string[]
  missingImages: number
  adminNote: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountName: string | null
  refundTransferredAt: string | null
  items: ReturnItem[]
}

function toReturn(dto: ReturnRowDto): ReturnRequest {
  return {
    id: dto.id,
    status: dto.status,
    orderId: dto.order.id,
    orderCode: dto.order.code,
    customerId: dto.user.id,
    customerName: dto.user.fullName,
    customerEmail: dto.user.email,
    reason: dto.reason,
    orderTotal: dto.order.totalAmount,
    subtotal: dto.order.subtotal,
    discount: dto.order.discountAmount,
    refundAmount: dto.refundAmount,
    createdAt: dto.createdAt,
    reviewedAt: dto.reviewedAt,
  }
}

export const returnsApi = {
  /** Một trang yêu cầu: backend tìm theo mã đơn, lọc trạng thái, sắp xếp và phân trang. */
  async page(state: ListState) {
    const { data, meta } = await http.getPage<ReturnRowDto>('/admin/return-requests', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
    })
    return { data: data.map(toReturn), meta }
  },

  async counts(): Promise<ReturnCounts> {
    const { total, ...byStatus } = await http.get<Record<ReturnStatus | 'total', number>>('/admin/return-requests/stats')
    return { ...byStatus, all: total }
  },

  async get(id: string): Promise<ReturnDetail> {
    const dto = await http.get<ReturnDetailDto>(`/admin/return-requests/${id}`)
    return {
      ...toReturn(dto),
      imageUrls: dto.imageUrls,
      missingImages: dto.missingImages,
      sealConfirmed: dto.sealConfirmed,
      adminNote: dto.adminNote,
      bank:
        dto.bankName && dto.bankAccountNumber && dto.bankAccountName
          ? { name: dto.bankName, number: dto.bankAccountNumber, holder: dto.bankAccountName }
          : null,
      refundedAt: dto.refundTransferredAt,
      items: dto.items,
    }
  },

  /** `note` bắt buộc khi từ chối; được gửi email cho khách. */
  decide: (id: string, decision: ReturnDecision, note: string) =>
    http.patch(`/admin/return-requests/${id}/decision`, { decision, adminNote: note.trim() || undefined }),
}
