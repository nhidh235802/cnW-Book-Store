export type PromotionStatus = 'active' | 'scheduled' | 'expired' | 'inactive' | 'draft'

export type DiscountType = 'percent' | 'fixed'

export interface Promotion {
  id: string
  name: string
  code: string
  discountType: DiscountType
  /** 10 = 10% (percent) hoặc $10 (fixed) */
  discountValue: number
  /** ISO date "YYYY-MM-DD" */
  startsAt: string
  endsAt: string
  /** null = không giới hạn */
  usageLimit: number | null
  usedCount: number
  status: PromotionStatus
  description: string
  updatedAt: string
}

export type PromotionInput = Omit<Promotion, 'id' | 'usedCount' | 'updatedAt'>
