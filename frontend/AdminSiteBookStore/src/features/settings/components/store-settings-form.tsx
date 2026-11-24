import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Form, FormError, FormGrid, Input, Select } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { settingsApi } from '../api'
import type { StoreSettings } from '../types'

const CURRENCY_OPTIONS = [
  { value: 'USD', label: 'USD – US Dollar' },
  { value: 'VND', label: 'VND – Vietnamese Dong' },
  { value: 'EUR', label: 'EUR – Euro' },
]

/** Tab "Store": thông tin cửa hàng và mặc định cho tồn kho. */
export function StoreSettingsForm({ store }: { store: StoreSettings }) {
  const form = useFormState({
    storeName: store.storeName,
    supportEmail: store.supportEmail,
    supportPhone: store.supportPhone,
    currency: store.currency,
    defaultLowStockThreshold: String(store.defaultLowStockThreshold),
  })
  const [nameError, setNameError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const save = useAction(settingsApi.updateStore)

  async function handleSubmit() {
    setSaved(false)
    if (!form.values.storeName.trim()) {
      setNameError('Store name is required.')
      return
    }
    setNameError(undefined)
    const ok = await save.run({
      ...form.values,
      storeName: form.values.storeName.trim(),
      defaultLowStockThreshold: Math.max(0, Number(form.values.defaultLowStockThreshold) || 0),
    })
    setSaved(ok)
  }

  return (
    <Card>
      <CardHeader title="Store details" />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <FormGrid>
            <Field label="Store name" required error={nameError}>
              <Input {...form.field('storeName')} />
            </Field>
            <Field label="Currency">
              <Select options={CURRENCY_OPTIONS} {...form.field('currency')} />
            </Field>
            <Field label="Support email">
              <Input type="email" {...form.field('supportEmail')} />
            </Field>
            <Field label="Support phone">
              <Input type="tel" {...form.field('supportPhone')} />
            </Field>
            <Field label="Default low-stock threshold" hint="Used for new books when no threshold is set.">
              <Input type="number" min={0} {...form.field('defaultLowStockThreshold')} />
            </Field>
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
