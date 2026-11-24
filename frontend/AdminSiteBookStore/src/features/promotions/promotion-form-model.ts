import type { DiscountType, Promotion, PromotionInput, PromotionStatus } from './types'

export type PromotionFormValues = {
  name: string
  code: string
  discountType: DiscountType
  discountValue: string
  status: PromotionStatus
  startsAt: string
  endsAt: string
  /** "" = không giới hạn */
  usageLimit: string
  description: string
}

export type PromotionFormErrors = Partial<Record<keyof PromotionFormValues, string>>

export function toPromotionFormValues(promotion: Promotion | null): PromotionFormValues {
  return {
    name: promotion?.name ?? '',
    code: promotion?.code ?? '',
    discountType: promotion?.discountType ?? 'percent',
    discountValue: promotion ? String(promotion.discountValue) : '',
    status: promotion?.status ?? 'draft',
    startsAt: promotion?.startsAt ?? '',
    endsAt: promotion?.endsAt ?? '',
    usageLimit: promotion?.usageLimit === null || !promotion ? '' : String(promotion.usageLimit),
    description: promotion?.description ?? '',
  }
}

export function validatePromotionForm(values: PromotionFormValues): PromotionFormErrors {
  const errors: PromotionFormErrors = {}
  const discount = Number(values.discountValue)
  const limit = Number(values.usageLimit)

  if (!values.name.trim()) errors.name = 'Name is required.'
  if (!/^[A-Z0-9_-]{3,20}$/i.test(values.code.trim())) errors.code = 'Use 3–20 letters, numbers, - or _.'
  if (values.discountValue.trim() === '' || !(discount > 0)) errors.discountValue = 'Enter a discount greater than 0.'
  else if (values.discountType === 'percent' && discount > 100) errors.discountValue = 'Percentage cannot exceed 100.'
  if (!values.startsAt) errors.startsAt = 'Pick a start date.'
  if (!values.endsAt) errors.endsAt = 'Pick an end date.'
  else if (values.startsAt && values.endsAt < values.startsAt) errors.endsAt = 'End date must be after the start date.'
  if (values.usageLimit.trim() !== '' && (!Number.isInteger(limit) || limit < 1)) {
    errors.usageLimit = 'Leave blank for unlimited, or enter a whole number ≥ 1.'
  }

  return errors
}

export function toPromotionInput(values: PromotionFormValues): PromotionInput {
  return {
    name: values.name.trim(),
    code: values.code.trim().toUpperCase(),
    discountType: values.discountType,
    discountValue: Number(values.discountValue),
    status: values.status,
    startsAt: values.startsAt,
    endsAt: values.endsAt,
    usageLimit: values.usageLimit.trim() === '' ? null : Number(values.usageLimit),
    description: values.description.trim(),
  }
}
