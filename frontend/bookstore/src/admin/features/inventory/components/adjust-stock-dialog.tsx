import { useState } from 'react'
import { paths } from '@/admin/app/paths'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Input, Select } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatDate } from '@/admin/lib/format'
import { inventoryApi } from '../api'
import { ADJUSTMENT_TYPES, RESTOCK_REASON, STOCK_ADJUSTMENT_REASONS, STOCK_LIMITS } from '../constants'
import type { AdjustmentType, InventoryRow } from '../types'

const MAX_STOCK = STOCK_LIMITS.quantity

interface AdjustStockDialogProps {
  /** null = đóng */
  book: InventoryRow | null
  onClose: () => void
}

export function AdjustStockDialog({ book, onClose }: AdjustStockDialogProps) {
  return (
    <Dialog open={book !== null} title="Adjust stock" onClose={onClose}>
      {book && <AdjustStockForm book={book} onClose={onClose} />}
    </Dialog>
  )
}

/** Lỗi của ô số lượng theo kiểu điều chỉnh (khớp luật của backend). */
function quantityError(type: AdjustmentType, input: string, stock: number): string | undefined {
  const quantity = Number(input)
  const min = type === 'set' ? 0 : 1
  if (input.trim() === '' || !Number.isInteger(quantity) || quantity < min || quantity > MAX_STOCK) {
    return `Enter a whole number from ${min} to ${MAX_STOCK.toLocaleString('en-US')}.`
  }
  if (type === 'set' && quantity === stock) return 'Stock is already at this quantity.'
  if (type === 'decrease' && quantity > stock) return `Only ${stock} in stock.`
  return undefined
}

function AdjustStockForm({ book, onClose }: { book: InventoryRow; onClose: () => void }) {
  const form = useFormState({ type: 'set', quantity: String(book.stock), reason: '' })
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string }>({})
  // Bị từ chối (vd. vừa có đơn mua mất hàng): tải lại để thấy tồn mới.
  const adjust = useAction(inventoryApi.adjust, { refreshOnError: true })
  const type = form.values.type as AdjustmentType
  // Trừ kho thì không thể là "nhập từ nhà cung cấp".
  const reasons =
    type === 'decrease'
      ? STOCK_ADJUSTMENT_REASONS.filter((reason) => reason.value !== RESTOCK_REASON)
      : STOCK_ADJUSTMENT_REASONS
  const restocking = form.values.reason === RESTOCK_REASON
  const quantity = Number(form.values.quantity)
  const nextStock = quantityError(type, form.values.quantity, book.stock)
    ? null
    : type === 'set'
      ? quantity
      : book.stock + (type === 'increase' ? quantity : -quantity)

  function changeType(next: string) {
    form.setValues((current) => ({
      type: next,
      quantity: next === 'set' ? String(book.stock) : '',
      reason: next === 'decrease' && current.reason === RESTOCK_REASON ? '' : current.reason,
    }))
    setErrors({})
    adjust.resetError()
  }

  async function handleSubmit() {
    if (restocking) return
    const nextErrors = {
      quantity: quantityError(type, form.values.quantity, book.stock),
      reason: form.values.reason ? undefined : 'Select a reason.',
    }
    setErrors(nextErrors)
    if (nextErrors.quantity || nextErrors.reason) return
    if (await adjust.run(book.id, type, quantity, form.values.reason)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <p className="text-base font-semibold">{book.title}</p>
        <p className="mt-1 text-xs text-ink-muted">{book.authorName}</p>
      </div>

      <Field label="Change">
        <Select options={ADJUSTMENT_TYPES} value={type} onChange={(event) => changeType(event.target.value)} />
      </Field>

      <div className="grid gap-5 pt-2 sm:grid-cols-2">
        <div>
          <p className="text-[13px] text-ink-muted">Current stock</p>
          <p className="mt-2 text-2xl font-semibold">{book.stock}</p>
        </div>
        {!restocking && (
          <Field
            label={type === 'set' ? 'New quantity' : type === 'increase' ? 'Quantity to add' : 'Quantity to remove'}
            error={errors.quantity}
            hint={type !== 'set' && nextStock !== null ? `New stock: ${nextStock}` : undefined}
          >
            <Input
              type="number"
              min={type === 'set' ? 0 : 1}
              max={MAX_STOCK}
              step={1}
              autoFocus
              {...form.field('quantity')}
            />
          </Field>
        )}
      </div>

      <Field label="Reason" error={errors.reason}>
        <Select placeholder="Select reason" options={reasons} {...form.field('reason')} />
      </Field>

      {restocking && (
        <p className="rounded-md bg-surface-muted px-3 py-2 text-[13px] text-ink-soft">
          Books bought from a supplier are recorded as a stock import, which keeps the supplier and the cost.
        </p>
      )}

      <p className="text-xs text-ink-muted">
        Threshold {book.lowStockThreshold} · Updated {formatDate(book.updatedAt)}
      </p>
      <FormError message={adjust.error} />
      {restocking ? (
        <div className="flex justify-end gap-3 py-6">
          <Button variant="secondary" className="min-w-28" onClick={onClose}>
            Cancel
          </Button>
          <ButtonLink className="min-w-32" to={`${paths.inventoryImportNew}?bookId=${encodeURIComponent(book.id)}`}>
            Create import
          </ButtonLink>
        </div>
      ) : (
        <DialogActions onCancel={onClose} pending={adjust.pending} />
      )}
    </Form>
  )
}
