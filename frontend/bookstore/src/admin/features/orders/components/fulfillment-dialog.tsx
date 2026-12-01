import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Select, Textarea } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { ordersApi } from '../api'
import { FULFILLMENT_STATUS, PAYMENT_STATUS, nextStatuses } from '../constants'
import type { Order } from '../types'

interface FulfillmentDialogProps {
  open: boolean
  order: Order
  onClose: () => void
}

/** "Update fulfillment" – chuyển đơn sang bước tiếp theo. Thanh toán chỉ đọc. */
export function FulfillmentDialog({ open, order, onClose }: FulfillmentDialogProps) {
  return (
    <Dialog open={open} title="Update fulfillment" onClose={onClose}>
      <FulfillmentForm order={order} onClose={onClose} />
    </Dialog>
  )
}

function FulfillmentForm({ order, onClose }: Omit<FulfillmentDialogProps, 'open'>) {
  const options = nextStatuses(order.status).map((value) => ({ value, label: FULFILLMENT_STATUS[value].label }))
  const form = useFormState({ status: options[0].value, note: '' })
  const update = useAction(ordersApi.updateFulfillment)

  async function handleSubmit() {
    if (await update.run(order.id, form.values)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-base font-semibold">{order.code}</p>
      <div className="flex items-center gap-12 text-[13px]">
        <span className="text-ink-muted">Current status</span>
        <span className="font-medium">{FULFILLMENT_STATUS[order.status].label}</span>
      </div>
      <Field label="New status">
        <Select options={options} {...form.field('status')} />
      </Field>
      <div className="flex items-center gap-12 text-[13px]">
        <span className="text-ink-muted">Payment</span>
        <span className="font-medium text-brand-600">{PAYMENT_STATUS[order.paymentStatus].label} · Read only</span>
      </div>
      <Field label="Note" hint="Saved in the order history and included in the email to the customer.">
        <Textarea rows={3} maxLength={500} placeholder="Add a note" {...form.field('note')} />
      </Field>
      <FormError message={update.error} />
      <DialogActions onCancel={onClose} pending={update.pending} submitLabel="Update" />
    </Form>
  )
}
