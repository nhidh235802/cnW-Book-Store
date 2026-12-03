import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type {
  Complaint,
  ComplaintCounts,
  ComplaintDetail,
  ComplaintStatus,
  ComplaintTarget,
  ComplaintType,
} from './types'

interface ComplaintRowDto {
  id: string
  code: string
  type: ComplaintType
  subject: string
  status: ComplaintStatus
  user: { id: string; fullName: string; email: string }
  orderCode: string | null
  createdAt: string
}

interface ComplaintDetailDto extends ComplaintRowDto {
  content: string
  imageUrls: string[]
  missingImages: number
  resolutionNote: string | null
  resolvedAt: string | null
  order: ComplaintDetail['order']
}

interface ComplaintStatsDto {
  total: number
  new: number
  inProgress: number
  resolved: number
  rejected: number
}

function toComplaint(dto: ComplaintRowDto): Complaint {
  return {
    id: dto.id,
    code: dto.code,
    type: dto.type,
    subject: dto.subject,
    status: dto.status,
    customerId: dto.user.id,
    customerName: dto.user.fullName,
    customerEmail: dto.user.email,
    orderCode: dto.orderCode,
    createdAt: dto.createdAt,
  }
}

export const complaintsApi = {
  /** Một trang khiếu nại: backend tìm theo mã / chủ đề / email, lọc, sắp xếp và phân trang. */
  async page(state: ListState) {
    const { data, meta } = await http.getPage<ComplaintRowDto>('/admin/complaints', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
      type: state.filters.type,
    })
    return { data: data.map(toComplaint), meta }
  },

  async counts(): Promise<ComplaintCounts> {
    const dto = await http.get<ComplaintStatsDto>('/admin/complaints/stats')
    return {
      all: dto.total,
      new: dto.new,
      in_progress: dto.inProgress,
      resolved: dto.resolved,
      rejected: dto.rejected,
    }
  },

  async get(id: string): Promise<ComplaintDetail> {
    const dto = await http.get<ComplaintDetailDto>(`/admin/complaints/${id}`)
    return {
      ...toComplaint(dto),
      content: dto.content,
      imageUrls: dto.imageUrls,
      missingImages: dto.missingImages,
      reply: dto.resolutionNote,
      resolvedAt: dto.resolvedAt,
      order: dto.order,
    }
  },

  /** `reply` bắt buộc khi đóng (resolved / rejected); được gửi email cho khách. */
  setStatus: (id: string, status: ComplaintTarget, reply?: string) =>
    http.patch(`/admin/complaints/${id}/status`, { status, resolutionNote: reply?.trim() || undefined }),
}
