import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Textarea } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { customersApi } from '../api'
import { CUSTOMER_LIMITS } from '../constants'
import type { Customer } from '../types'

interface CustomerStatusDialogProps {
  open: boolean
  customer: Customer
  onClose: () => void
}

/** Khóa (bắt buộc có lý do) hoặc mở khóa (lý do tùy chọn), tùy trạng thái hiện tại. */
export function CustomerStatusDialog({ open, customer, onClose }: CustomerStatusDialogProps) {
  const title = customer.status === 'locked' ? 'Unlock account' : 'Lock account'
  return (
    <Dialog open={open} title={title} size="sm" onClose={onClose}>
      <CustomerStatusForm customer={customer} onClose={onClose} />
    </Dialog>
  )
}

function CustomerStatusForm({ customer, onClose }: Omit<CustomerStatusDialogProps, 'open'>) {
  // Chốt hành động lúc mở dialog: sau khi lưu, trạng thái đổi nhưng chữ trong dialog đang đóng không nhảy.
  const [unlocking] = useState(customer.status === 'locked')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string>()
  // Người khác vừa đổi trạng thái → backend từ chối; tải lại để nút phản ánh đúng.
  const change = useAction(customersApi.setStatus, { refreshOnError: true })

  async function handleSubmit() {
    if (!unlocking && !reason.trim()) return setReasonError('Enter a reason for locking this account.')
    if (await change.run(customer.id, unlocking ? 'active' : 'locked', reason.trim())) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-ink-soft">
        {unlocking
          ? `${customer.name} will be able to sign in again.`
          : `${customer.name} will be signed out everywhere and cannot sign in until unlocked.`}
      </p>
      <Field
        label={unlocking ? 'Reason (optional)' : 'Reason'}
        required={!unlocking}
        error={reasonError}
        hint="Kept in the audit log. The customer does not see it."
      >
        <Textarea
          autoFocus
          rows={3}
          maxLength={CUSTOMER_LIMITS.reason}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            setReasonError(undefined)
          }}
        />
      </Field>
      <FormError message={change.error} />
      <DialogActions onCancel={onClose} pending={change.pending} submitLabel={unlocking ? 'Unlock' : 'Lock account'} />
    </Form>
  )
}
