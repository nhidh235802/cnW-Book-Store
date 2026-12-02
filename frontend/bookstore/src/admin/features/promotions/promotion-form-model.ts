import { toIsoDate } from '@/admin/lib/format'
import type { PaymentMethod } from '@/admin/features/orders/types'
import type { DiscountType, Promotion, PromotionInput } from './types'

export type PromotionFormValues = {
  code: string
  discountType: DiscountType
  discountValue: string
  maxDiscount: string
  minOrderAmount: string
  paymentMethod: PaymentMethod | ''
  enabled: 'yes' | 'no'
  startsAt: string
  endsAt: string
  /** "" = không giới hạn */
  usageLimit: string
  perUserLimit: string
  description: string
}

export type PromotionFormErrors = Partial<Record<keyof PromotionFormValues, string>>

export function toPromotionFormValues(promotion: Promotion | null): PromotionFormValues {
  return {
    code: promotion?.code ?? '',
    discountType: promotion?.discountType ?? 'percent',
    discountValue: promotion ? String(promotion.discountValue) : '',
    maxDiscount: promotion?.maxDiscount == null ? '' : String(promotion.maxDiscount),
    minOrderAmount: String(promotion?.minOrderAmount ?? 0),
    paymentMethod: promotion?.paymentMethod ?? '',
    // Mã mới mặc định tắt để không có hiệu lực ngoài ý muốn.
    enabled: promotion?.isActive ? 'yes' : 'no',
    startsAt: promotion ? toIsoDate(promotion.startsAt) : '',
    endsAt: promotion ? toIsoDate(promotion.endsAt) : '',
    usageLimit: promotion?.usageLimit == null ? '' : String(promotion.usageLimit),
    perUserLimit: String(promotion?.perUserLimit ?? 1),
    description: promotion?.description ?? '',
  }
}

/** Cùng giới hạn với backend (`SaveCouponDto`). */
export const MAX_NUMBER = 1_000_000_000
export const MAX_DESCRIPTION = 500

function isInteger(value: string, min: number): boolean {
  const number = Number(value)
  return value.trim() !== '' && Number.isInteger(number) && number >= min && number <= MAX_NUMBER
}

/** Ô ngày cho gõ cả năm 5–6 chữ số, `new Date()` không đọc được. */
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

export function validatePromotionForm(values: PromotionFormValues, promotion: Promotion | null): PromotionFormErrors {
  const errors: PromotionFormErrors = {}

  if (!/^[A-Z0-9_-]{3,30}$/i.test(values.code.trim())) errors.code = 'Use 3–30 letters, numbers, - or _.'
  if (!isInteger(values.discountValue, 1)) errors.discountValue = 'Enter a whole number from 1 to 1,000,000,000.'
  else if (values.discountType === 'percent' && Number(values.discountValue) > 100) {
    errors.discountValue = 'Percentage cannot exceed 100.'
  }
  if (values.discountType === 'percent' && values.maxDiscount.trim() && !isInteger(values.maxDiscount, 1)) {
    errors.maxDiscount = 'Leave blank for no cap, or enter an amount from 1 to 1,000,000,000.'
  }
  if (!isInteger(values.minOrderAmount, 0)) errors.minOrderAmount = 'Enter an amount from 0 to 1,000,000,000.'
  if (!isDate(values.startsAt)) errors.startsAt = 'Pick a start date.'
  if (!isDate(values.endsAt)) errors.endsAt = 'Pick an end date.'
  else if (isDate(values.startsAt) && values.endsAt < values.startsAt) errors.endsAt = 'End date must be after the start date.'
  if (values.usageLimit.trim() && !isInteger(values.usageLimit, 1)) {
    errors.usageLimit = 'Leave blank for unlimited, or enter a number from 1 to 1,000,000,000.'
  } else if (values.usageLimit.trim() && promotion && Number(values.usageLimit) < promotion.usedCount) {
    errors.usageLimit = `Already used ${promotion.usedCount} times.`
  }
  if (!isInteger(values.perUserLimit, 1)) errors.perUserLimit = 'Enter a whole number from 1 to 1,000,000,000.'
  if (values.description.trim().length > MAX_DESCRIPTION) {
    errors.description = `Keep it within ${MAX_DESCRIPTION} characters.`
  }

  return errors
}

/** Giữ nguyên giờ đã lưu nếu ngày không đổi; ngày mới tính trọn ngày theo giờ Việt Nam. */
function toInstant(date: string, time: string, saved: string | undefined): string {
  return saved && toIsoDate(saved) === date ? saved : new Date(`${date}T${time}+07:00`).toISOString()
}

const optionalNumber = (value: string) => (value.trim() === '' ? null : Number(value))

export function toPromotionInput(values: PromotionFormValues, promotion: Promotion | null): PromotionInput {
  return {
    code: values.code.trim().toUpperCase(),
    discountType: values.discountType,
    discountValue: Number(values.discountValue),
    maxDiscount: values.discountType === 'percent' ? optionalNumber(values.maxDiscount) : null,
    minOrderAmount: Number(values.minOrderAmount),
    paymentMethod: values.paymentMethod || null,
    isActive: values.enabled === 'yes',
    startsAt: toInstant(values.startsAt, '00:00:00', promotion?.startsAt),
    endsAt: toInstant(values.endsAt, '23:59:59', promotion?.endsAt),
    usageLimit: optionalNumber(values.usageLimit),
    perUserLimit: Number(values.perUserLimit),
    description: values.description.trim(),
  }
}
