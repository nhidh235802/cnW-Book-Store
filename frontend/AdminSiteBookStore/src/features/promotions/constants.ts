import { formatCurrency } from '@/lib/format'
import type { StatusConfig } from '@/lib/status'
import type { DiscountType, Promotion, PromotionStatus } from './types'

export const PROMOTION_STATUS: StatusConfig<PromotionStatus> = {
  active: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'warning' },
  expired: { label: 'Expired', tone: 'neutral' },
  inactive: { label: 'Inactive', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
}

export const DISCOUNT_TYPE_OPTIONS: { value: DiscountType; label: string }[] = [
  { value: 'percent', label: 'Percentage (%)' },
  { value: 'fixed', label: 'Fixed amount ($)' },
]

/** 10% → "10% OFF", $5 → "$5.00 OFF" */
export function formatDiscount(promotion: Pick<Promotion, 'discountType' | 'discountValue'>): string {
  return promotion.discountType === 'percent'
    ? `${promotion.discountValue}% OFF`
    : `${formatCurrency(promotion.discountValue)} OFF`
}

/** "128 / 500" hoặc "46 / ∞" */
export function formatUsage(promotion: Pick<Promotion, 'usedCount' | 'usageLimit'>): string {
  const limit = promotion.usageLimit === null ? '∞' : promotion.usageLimit.toLocaleString('en-US')
  return `${promotion.usedCount.toLocaleString('en-US')} / ${limit}`
}
