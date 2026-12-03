import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { http } from '@/admin/lib/http'
import type { Promotion, PromotionCounts, PromotionInput, PromotionStatus } from './types'

interface CouponDto extends Omit<Promotion, 'status' | 'description'> {
  description: string | null
  state: PromotionStatus
}

function toPromotion({ state, description, ...coupon }: CouponDto): Promotion {
  return { ...coupon, status: state, description: description ?? '' }
}

function toBody(input: PromotionInput) {
  return { ...input, description: input.description || null }
}

export const promotionsApi = {
  /** Một trang mã: backend tìm theo mã/mô tả, lọc trạng thái và loại giảm, sắp xếp, phân trang. */
  async page(state: ListState) {
    const type = state.filters.type
    const { data, meta } = await http.getPage<CouponDto>('/admin/coupons', {
      ...pagingQuery(state),
      sort: state.sort,
      state: state.tab === 'all' ? undefined : state.tab,
      discountType: type === 'percent' || type === 'fixed' ? type : undefined,
    })
    return { data: data.map(toPromotion), meta }
  },

  async counts(): Promise<PromotionCounts> {
    const { total, ...byState } = await http.get<Record<PromotionStatus | 'total', number>>('/admin/coupons/stats')
    return { ...byState, all: total }
  },

  create: (input: PromotionInput) => http.post('/admin/coupons', toBody(input)),

  update: (id: string, input: PromotionInput) => http.put(`/admin/coupons/${id}`, toBody(input)),

  /** Bật / tắt mã mà không phải gửi lại cả form. */
  setActive: (id: string, isActive: boolean) => http.patch(`/admin/coupons/${id}/status`, { isActive }),

  /** Chỉ xóa được mã chưa từng dùng; ngược lại backend trả 409. */
  remove: (id: string) => http.delete(`/admin/coupons/${id}`),
}
