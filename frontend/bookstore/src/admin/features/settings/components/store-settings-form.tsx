import { useState } from 'react'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, Form, FormError, FormGrid, Input } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { settingsApi } from '../api'
import type { StoreSettings } from '../types'

type FieldName = keyof StoreSettings

/** Giới hạn khớp với backend (UpdateStoreSettingsDto). */
const FIELDS: { name: FieldName; label: string; hint?: string; prefix?: string; min: number; max: number }[] = [
  { name: 'shippingFee', label: 'Shipping fee', prefix: '₫', min: 0, max: 1_000_000 },
  {
    name: 'lowStockThreshold',
    label: 'Low-stock threshold',
    hint: 'Applies to every book.',
    min: 0,
    max: 1000,
  },
  {
    name: 'returnWindowDays',
    label: 'Return window (days)',
    hint: 'How long after delivery a customer can request a return.',
    min: 1,
    max: 60,
  },
  {
    name: 'refusedRestockDays',
    label: 'Refused delivery restock (days)',
    hint: 'How long until refused orders go back into stock.',
    min: 1,
    max: 60,
  },
  { name: 'bankingQrTtlMinutes', label: 'Bank transfer QR lifetime (minutes)', min: 1, max: 120 },
]

/** Tab "Store": cấu hình vận hành của cửa hàng. */
export function StoreSettingsForm({ store }: { store: StoreSettings }) {
  const form = useFormState(
    Object.fromEntries(FIELDS.map(({ name }) => [name, String(store[name])])) as Record<FieldName, string>,
  )
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [saved, setSaved] = useState(false)
  const save = useAction(settingsApi.updateStore)

  async function handleSubmit() {
    setSaved(false)
    const nextErrors: typeof errors = {}
    for (const { name, min, max } of FIELDS) {
      const text = form.values[name].trim()
      const value = Number(text)
      if (text === '' || !Number.isInteger(value) || value < min || value > max) {
        nextErrors[name] = `Enter a whole number from ${min} to ${max}.`
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const next = Object.fromEntries(FIELDS.map(({ name }) => [name, Number(form.values[name])]))
    setSaved(await save.run(next as Record<FieldName, number>))
  }

  return (
    <Card>
      <CardHeader title="Store settings" />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <FormGrid>
            {FIELDS.map(({ name, label, hint, prefix, min, max }) => (
              <Field key={name} label={label} hint={hint} error={errors[name]}>
                <Input type="number" prefix={prefix} min={min} max={max} step={1} {...form.field(name)} />
              </Field>
            ))}
          </FormGrid>
          <FormError message={save.error} />
          <div className="flex items-center justify-end gap-4 pt-2">
            {saved && <span className="text-[13px] text-brand-600">Changes saved.</span>}
            <Button type="submit" disabled={save.pending} className="min-w-44">
              {save.pending ? 'Saving…' : 'Save store settings'}
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  )
}
