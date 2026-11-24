import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Field, Form, FormError, Select, Textarea } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { statusOptions } from '@/lib/status'
import { ordersApi } from '../api'
import { FULFILLMENT_STATUS, PAYMENT_STATUS } from '../constants'
import type { Order } from '../types'

interface FulfillmentDialogProps {
  open: boolean
  order: Order
  onClose: () => void
}

/** "Update fulfillment" – đổi trạng thái giao hàng + ghi chú nội bộ. Thanh toán chỉ đọc. */
export function FulfillmentDialog({ open, order, onClose }: FulfillmentDialogProps) {
  return (
    <Dialog open={open} title="Update fulfillment" onClose={onClose}>
      <FulfillmentForm order={order} onClose={onClose} />
    </Dialog>
  )
}

function FulfillmentForm({ order, onClose }: Omit<FulfillmentDialogProps, 'open'>) {
  const form = useFormState({ status: order.status, internalNote: order.internalNote })
  const update = useAction(ordersApi.updateFulfillment)

  async function handleSubmit() {
    if (await update.run(order.id, form.values)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-base font-semibold">{order.id}</p>
      <Field label="Fulfillment status">
        <Select options={statusOptions(FULFILLMENT_STATUS)} {...form.field('status')} />
      </Field>
      <div className="flex items-center gap-12 text-[13px]">
        <span className="text-ink-muted">Payment</span>
        <span className="font-medium text-brand-600">{PAYMENT_STATUS[order.paymentStatus].label} · Read only</span>
      </div>
      <Field label="Internal note">
        <Textarea rows={3} placeholder="Add a note" {...form.field('internalNote')} />
      </Field>
      <FormError message={update.error} />
      <DialogActions onCancel={onClose} pending={update.pending} submitLabel="Update" />
    </Form>
  )
}
