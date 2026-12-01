import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Input, Select } from '@/admin/components/ui/form'
import { booksApi } from '@/admin/features/books/api'
import type { BookRow } from '@/admin/features/books/types'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatDate } from '@/admin/lib/format'
import { STOCK_ADJUSTMENT_REASONS } from '../constants'

interface AdjustStockDialogProps {
  /** null = đóng */
  book: BookRow | null
  onClose: () => void
}

export function AdjustStockDialog({ book, onClose }: AdjustStockDialogProps) {
  return (
    <Dialog open={book !== null} title="Adjust stock" onClose={onClose}>
      {book && <AdjustStockForm book={book} onClose={onClose} />}
    </Dialog>
  )
}

function AdjustStockForm({ book, onClose }: { book: BookRow; onClose: () => void }) {
  const form = useFormState({ quantity: String(book.stock), reason: '' })
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string }>({})
  const adjust = useAction(booksApi.adjustStock)

  async function handleSubmit() {
    const quantity = Number(form.values.quantity)
    const nextErrors = {
      quantity:
        form.values.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 0
          ? 'Enter a whole number ≥ 0.'
          : quantity === book.stock
            ? 'Stock is already at this quantity.'
            : undefined,
      reason: form.values.reason ? undefined : 'Select a reason.',
    }
    setErrors(nextErrors)
    if (nextErrors.quantity || nextErrors.reason) return
    if (await adjust.run(book.id, quantity, form.values.reason)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <p className="text-base font-semibold">{book.title}</p>
        <p className="mt-1 text-xs text-ink-muted">{book.authorName}</p>
      </div>

      <div className="grid gap-5 pt-2 sm:grid-cols-2">
        <div>
          <p className="text-[13px] text-ink-muted">Current stock</p>
          <p className="mt-2 text-2xl font-semibold">{book.stock}</p>
        </div>
        <Field label="New quantity" error={errors.quantity}>
          <Input type="number" min={0} step={1} autoFocus {...form.field('quantity')} />
        </Field>
      </div>

      <Field label="Reason" error={errors.reason}>
        <Select placeholder="Select reason" options={STOCK_ADJUSTMENT_REASONS} {...form.field('reason')} />
      </Field>

      <p className="text-xs text-ink-muted">
        Threshold {book.lowStockThreshold} · Updated {formatDate(book.updatedAt)}
      </p>
      <FormError message={adjust.error} />
      <DialogActions onCancel={onClose} pending={adjust.pending} />
    </Form>
  )
}
