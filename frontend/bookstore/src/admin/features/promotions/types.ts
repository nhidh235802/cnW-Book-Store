import type { PaymentMethod } from '@/admin/features/orders/types'

/** Trạng thái backend tính từ isActive + thời gian hiệu lực, không sửa trực tiếp. */
export type PromotionStatus = 'active' | 'scheduled' | 'expired' | 'disabled'

export type DiscountType = 'percent' | 'fixed'

/** Số mã theo trạng thái, cho nhãn tab. */
export type PromotionCounts = Record<PromotionStatus | 'all', number>

/** Mã giảm giá (backend: coupon). */
export interface Promotion {
  id: string
  code: string
  description: string
  discountType: DiscountType
  /** 10 = 10% (percent) hoặc số tiền VND (fixed) */
  discountValue: number
  /** Trần giảm khi discountType = percent; null = không giới hạn */
  maxDiscount: number | null
  minOrderAmount: number
  /** null = mọi phương thức */
  paymentMethod: PaymentMethod | null
  /** Thời điểm ISO */
  startsAt: string
  endsAt: string
  /** null = không giới hạn */
  usageLimit: number | null
  perUserLimit: number
  usedCount: number
  isActive: boolean
  status: PromotionStatus
  updatedAt: string
}

export type PromotionInput = Omit<Promotion, 'id' | 'usedCount' | 'status' | 'updatedAt'>
