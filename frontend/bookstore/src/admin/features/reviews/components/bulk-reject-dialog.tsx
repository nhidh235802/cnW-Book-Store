import { useState, type FormEvent } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, FormError, Textarea } from '@/admin/components/ui/form'

interface BulkRejectDialogProps {
  open: boolean
  /** Số review sẽ bị từ chối. */
  count: number
  pending: boolean
  error: string | null
  onReject: (reason: string) => void
  onClose: () => void
}

export function BulkRejectDialog({ open, onClose, ...props }: BulkRejectDialogProps) {
  return (
    <Dialog open={open} title="Reject selected reviews" size="sm" onClose={onClose}>
      <RejectForm onClose={onClose} {...props} />
    </Dialog>
  )
}

/** Mount lại mỗi lần mở dialog nên ô lý do luôn bắt đầu trống. */
function RejectForm({ count, pending, error, onReject, onClose }: Omit<BulkRejectDialogProps, 'open'>) {
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string>()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!reason.trim()) return setReasonError('Enter a reason to reject these reviews.')
    onReject(reason.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-ink-soft">
        {count} review{count === 1 ? '' : 's'} will be rejected. The same reason is emailed to each writer.
      </p>
      <Field label="Reject reason" error={reasonError}>
        <Textarea
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            setReasonError(undefined)
          }}
        />
      </Field>
      <FormError message={error} />
      <DialogActions onCancel={onClose} pending={pending} submitLabel="Reject" />
    </form>
  )
}
