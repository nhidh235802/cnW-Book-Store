import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, FormGrid, Input, Select, Textarea } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { PAYMENT_METHOD_LABELS } from '@/admin/features/orders/constants'
import { promotionsApi } from '../api'
import { DISCOUNT_TYPE_OPTIONS, formatUsage } from '../constants'
import {
  MAX_DESCRIPTION,
  MAX_NUMBER,
  toPromotionFormValues,
  toPromotionInput,
  validatePromotionForm,
  type PromotionFormErrors,
} from '../promotion-form-model'
import type { Promotion, PromotionInput } from '../types'

const ENABLED_OPTIONS = [
  { value: 'yes', label: 'Enabled' },
  { value: 'no', label: 'Disabled' },
]

const PAYMENT_METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }))

interface PromotionEditorProps {
  open: boolean
  /** null = tạo mới */
  promotion: Promotion | null
  onClose: () => void
}

/** "Promotion editor" – Figma: "Create or edit in one dialog". */
export function PromotionEditor({ open, promotion, onClose }: PromotionEditorProps) {
  return (
    <Dialog open={open} title="Promotion editor" size="lg" onClose={onClose}>
      <PromotionEditorForm promotion={promotion} onClose={onClose} />
    </Dialog>
  )
}

function PromotionEditorForm({ promotion, onClose }: Omit<PromotionEditorProps, 'open'>) {
  const form = useFormState(toPromotionFormValues(promotion))
  const [errors, setErrors] = useState<PromotionFormErrors>({})
  // Bị từ chối (vd. mã vừa có lượt dùng) thì tải lại danh sách để mở lại là thấy đúng trạng thái.
  const save = useAction(
    (input: PromotionInput) => (promotion ? promotionsApi.update(promotion.id, input) : promotionsApi.create(input)),
    { refreshOnError: true },
  )

  async function handleSubmit() {
    const nextErrors = validatePromotionForm(form.values, promotion)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    if (await save.run(toPromotionInput(form.values, promotion))) onClose()
  }

  function control(name: keyof typeof form.values) {
    return { ...form.field(name), 'aria-invalid': errors[name] ? true : undefined }
  }

  const isPercent = form.values.discountType === 'percent'
  // Backend không cho đổi mã / loại / giá trị khi mã đã có lượt dùng.
  const locked = promotion !== null && promotion.usedCount > 0

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Code" error={errors.code} hint={locked ? 'Already used, cannot be changed.' : undefined}>
          <Input autoFocus={!locked} className="uppercase" maxLength={30} disabled={locked} {...control('code')} />
        </Field>
        <Field label="Status">
          <Select options={ENABLED_OPTIONS} {...form.field('enabled')} />
        </Field>

        <Field label="Discount" error={errors.discountValue}>
          <div className="flex gap-2">
            {/* Keeps its width: the amount input next to it would otherwise squeeze it on phones. */}
            <div className="shrink-0">
              <Select
                className="w-40"
                aria-label="Discount type"
                options={DISCOUNT_TYPE_OPTIONS}
                disabled={locked}
                {...form.field('discountType')}
              />
            </div>
            <Input
              type="number"
              min={1}
              max={isPercent ? 100 : MAX_NUMBER}
              step={1}
              placeholder={isPercent ? '10' : '50000'}
              disabled={locked}
              {...control('discountValue')}
            />
          </div>
        </Field>
        <Field
          label="Maximum discount"
          error={errors.maxDiscount}
          hint={isPercent ? 'Leave blank for no cap.' : 'Only for percentage discounts.'}
        >
          <Input prefix="₫" type="number" min={1} max={MAX_NUMBER} step={1} disabled={!isPercent} {...control('maxDiscount')} />
        </Field>

        <Field label="Minimum order" error={errors.minOrderAmount}>
          <Input prefix="₫" type="number" min={0} max={MAX_NUMBER} step={1} {...control('minOrderAmount')} />
        </Field>
        <Field label="Payment method">
          <Select placeholder="Any method" options={PAYMENT_METHOD_OPTIONS} {...form.field('paymentMethod')} />
        </Field>

        <Field label="Starts" error={errors.startsAt}>
          <Input type="date" {...control('startsAt')} />
        </Field>
        <Field label="Ends" error={errors.endsAt}>
          <Input type="date" {...control('endsAt')} />
        </Field>

        <Field
          label="Usage limit"
          error={errors.usageLimit}
          hint={promotion ? `Used ${formatUsage(promotion)}` : 'Leave blank for unlimited.'}
        >
          <Input type="number" min={1} max={MAX_NUMBER} placeholder="Unlimited" {...control('usageLimit')} />
        </Field>
        <Field label="Limit per customer" error={errors.perUserLimit}>
          <Input type="number" min={1} max={MAX_NUMBER} {...control('perUserLimit')} />
        </Field>
      </FormGrid>

      <Field label="Description" error={errors.description}>
        <Textarea maxLength={MAX_DESCRIPTION} {...control('description')} />
      </Field>

      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
