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

function isInteger(value: string, min: number): boolean {
  const number = Number(value)
  return value.trim() !== '' && Number.isInteger(number) && number >= min
}

export function validatePromotionForm(values: PromotionFormValues, promotion: Promotion | null): PromotionFormErrors {
  const errors: PromotionFormErrors = {}

  if (!/^[A-Z0-9_-]{3,30}$/i.test(values.code.trim())) errors.code = 'Use 3–30 letters, numbers, - or _.'
  if (!isInteger(values.discountValue, 1)) errors.discountValue = 'Enter a whole number ≥ 1.'
  else if (values.discountType === 'percent' && Number(values.discountValue) > 100) {
    errors.discountValue = 'Percentage cannot exceed 100.'
  }
  if (values.discountType === 'percent' && values.maxDiscount.trim() && !isInteger(values.maxDiscount, 1)) {
    errors.maxDiscount = 'Leave blank for no cap, or enter a whole amount ≥ 1.'
  }
  if (!isInteger(values.minOrderAmount, 0)) errors.minOrderAmount = 'Enter a whole amount ≥ 0.'
  if (!values.startsAt) errors.startsAt = 'Pick a start date.'
  if (!values.endsAt) errors.endsAt = 'Pick an end date.'
  else if (values.startsAt && values.endsAt < values.startsAt) errors.endsAt = 'End date must be after the start date.'
  if (values.usageLimit.trim() && !isInteger(values.usageLimit, 1)) {
    errors.usageLimit = 'Leave blank for unlimited, or enter a whole number ≥ 1.'
  } else if (values.usageLimit.trim() && promotion && Number(values.usageLimit) < promotion.usedCount) {
    errors.usageLimit = `Already used ${promotion.usedCount} times.`
  }
  if (!isInteger(values.perUserLimit, 1)) errors.perUserLimit = 'Enter a whole number ≥ 1.'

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
