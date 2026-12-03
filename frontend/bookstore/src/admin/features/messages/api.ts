import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { ContactMessage, MessageCounts, MessageStatus } from './types'

interface MessageStatsDto {
  total: number
  new: number
  inProgress: number
  replied: number
  closed: number
}

export const messagesApi = {
  /** Một trang tin liên hệ: backend tìm theo tên / email / chủ đề, lọc, sắp xếp và phân trang. */
  page: (state: ListState) =>
    http.getPage<ContactMessage>('/admin/contact-messages', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.tab === 'all' ? undefined : state.tab,
    }),

  async counts(): Promise<MessageCounts> {
    const dto = await http.get<MessageStatsDto>('/admin/contact-messages/stats')
    return { all: dto.total, new: dto.new, in_progress: dto.inProgress, replied: dto.replied, closed: dto.closed }
  },

  get: (id: string) => http.get<ContactMessage>(`/admin/contact-messages/${id}`),

  setStatus: (id: string, status: MessageStatus) => http.patch(`/admin/contact-messages/${id}/status`, { status }),

  /** Lưu (hoặc thay) phản hồi; không gửi email. 409 nếu tin đã đóng. */
  reply: (id: string, reply: string) => http.post(`/admin/contact-messages/${id}/reply`, { reply }),
}
