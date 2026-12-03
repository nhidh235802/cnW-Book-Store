import { paths } from '@/admin/app/paths'
import { http } from '@/admin/lib/http'
import type { PendingWork } from './types'

interface NotificationsDto {
  returnRequests: number
  complaints: number
  contactMessages: number
  reviews: number
  orders: number
  total: number
}

export const notificationsApi = {
  /** Đủ 5 loại (kể cả số 0), theo thứ tự trên sidebar. `to` mở đúng tab của danh sách. */
  async pending(): Promise<PendingWork> {
    const dto = await http.get<NotificationsDto>('/admin/notifications')
    return {
      total: dto.total,
      items: [
        { label: 'Orders to confirm', to: `${paths.orders}?tab=pending_confirmation`, count: dto.orders },
        { label: 'New return requests', to: `${paths.returns}?tab=requested`, count: dto.returnRequests },
        { label: 'New complaints', to: `${paths.complaints}?tab=new`, count: dto.complaints },
        { label: 'New messages', to: `${paths.messages}?tab=new`, count: dto.contactMessages },
        { label: 'Reviews to moderate', to: `${paths.reviews}?tab=pending`, count: dto.reviews },
      ],
    }
  },
}
