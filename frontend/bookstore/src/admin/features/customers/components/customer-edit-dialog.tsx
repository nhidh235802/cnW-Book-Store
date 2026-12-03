import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, FormGrid, Input } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { isPhone } from '@/admin/lib/format'
import { customersApi } from '../api'
import { CUSTOMER_LIMITS } from '../constants'
import type { Customer } from '../types'

interface CustomerEditDialogProps {
  open: boolean
  customer: Customer
  onClose: () => void
}

export function CustomerEditDialog({ open, customer, onClose }: CustomerEditDialogProps) {
  return (
    <Dialog open={open} title="Edit customer" onClose={onClose}>
      <CustomerEditForm customer={customer} onClose={onClose} />
    </Dialog>
  )
}

function CustomerEditForm({ customer, onClose }: Omit<CustomerEditDialogProps, 'open'>) {
  const form = useFormState({ fullName: customer.name, phone: customer.phone ?? '' })
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({})
  const save = useAction(customersApi.update)

  async function handleSubmit() {
    const fullName = form.values.fullName.trim()
    const phone = form.values.phone.trim()
    const nextErrors = {
      fullName: fullName ? undefined : 'Full name is required.',
      phone: !phone || isPhone(phone) ? undefined : 'Use 8 to 15 digits, optionally starting with +.',
    }
    setErrors(nextErrors)
    if (nextErrors.fullName || nextErrors.phone) return
    if (await save.run(customer.id, { fullName, phone: phone || null })) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Full name" required error={errors.fullName}>
          <Input autoFocus maxLength={CUSTOMER_LIMITS.name} {...form.field('fullName')} />
        </Field>
        <Field label="Phone" error={errors.phone} hint="Leave empty to remove it.">
          <Input type="tel" maxLength={CUSTOMER_LIMITS.phone} {...form.field('phone')} />
        </Field>
      </FormGrid>
      <p className="text-xs text-ink-muted">The email address cannot be changed.</p>
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
