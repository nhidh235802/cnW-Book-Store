import { http } from '@/admin/lib/http'
import type { Promotion, PromotionInput, PromotionStatus } from './types'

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
  async list(): Promise<Promotion[]> {
    return (await http.all<CouponDto>('/admin/coupons')).map(toPromotion)
  },

  create: (input: PromotionInput) => http.post('/admin/coupons', toBody(input)),

  update: (id: string, input: PromotionInput) => http.put(`/admin/coupons/${id}`, toBody(input)),
}
