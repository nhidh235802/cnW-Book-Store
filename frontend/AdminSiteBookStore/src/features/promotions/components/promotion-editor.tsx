import { useState } from 'react'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Field, Form, FormError, FormGrid, Input, Select, Textarea } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { statusOptions } from '@/lib/status'
import { promotionsApi } from '../api'
import { DISCOUNT_TYPE_OPTIONS, PROMOTION_STATUS, formatUsage } from '../constants'
import {
  toPromotionFormValues,
  toPromotionInput,
  validatePromotionForm,
  type PromotionFormErrors,
} from '../promotion-form-model'
import type { Promotion, PromotionInput } from '../types'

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
  const save = useAction((input: PromotionInput) =>
    promotion ? promotionsApi.update(promotion.id, input) : promotionsApi.create(input),
  )

  async function handleSubmit() {
    const nextErrors = validatePromotionForm(form.values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    if (await save.run(toPromotionInput(form.values))) onClose()
  }

  function control(name: keyof typeof form.values) {
    return { ...form.field(name), 'aria-invalid': errors[name] ? true : undefined }
  }

  const isPercent = form.values.discountType === 'percent'

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Name" error={errors.name}>
          <Input autoFocus {...control('name')} />
        </Field>
        <Field label="Code" error={errors.code}>
          <Input className="uppercase" {...control('code')} />
        </Field>

        <Field label="Discount" error={errors.discountValue}>
          <div className="flex gap-2">
            <Select
              className="w-40"
              aria-label="Discount type"
              options={DISCOUNT_TYPE_OPTIONS}
              {...form.field('discountType')}
            />
            <Input
              type="number"
              min={0}
              step={isPercent ? 1 : 0.01}
              placeholder={isPercent ? '10' : '5.00'}
              {...control('discountValue')}
            />
          </div>
        </Field>
        <Field label="Status">
          <Select options={statusOptions(PROMOTION_STATUS)} {...form.field('status')} />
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
          <Input type="number" min={1} placeholder="Unlimited" {...control('usageLimit')} />
        </Field>
      </FormGrid>

      <Field label="Description">
        <Textarea {...form.field('description')} />
      </Field>

      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
