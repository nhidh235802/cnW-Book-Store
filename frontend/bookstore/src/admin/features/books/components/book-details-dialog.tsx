import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormGrid, Input, Select, Textarea, type SelectOption } from '@/admin/components/ui/form'
import { useFormState } from '@/admin/hooks/use-form-state'
import {
  BOOK_LIMITS,
  fromDetailsFormValues,
  toDetailsFormValues,
  validateDetailsForm,
  type BookDetailsFormErrors,
} from '../book-form-model'
import { languageOptions } from '../constants'
import type { BookDetails } from '../types'

interface BookDetailsDialogProps {
  open: boolean
  value: BookDetails
  publishers: readonly SelectOption[]
  onClose: () => void
  /** Bấm "Done" → trả dữ liệu mới về form cha (chưa lưu lên server). */
  onDone: (value: BookDetails) => void
}

/** Dialog "Book details" – dùng chung cho cả Add book và Edit book. */
export function BookDetailsDialog({ open, onClose, ...props }: BookDetailsDialogProps) {
  return (
    <Dialog open={open} title="Book details" size="lg" onClose={onClose}>
      <BookDetailsForm onClose={onClose} {...props} />
    </Dialog>
  )
}

function BookDetailsForm({ value, publishers, onClose, onDone }: Omit<BookDetailsDialogProps, 'open'>) {
  const form = useFormState(toDetailsFormValues(value))
  const [errors, setErrors] = useState<BookDetailsFormErrors>({})

  function handleDone() {
    const nextErrors = validateDetailsForm(form.values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onDone(fromDetailsFormValues(form.values))
    onClose()
  }

  return (
    <Form onSubmit={handleDone}>
      <FormGrid>
        <Field label="Publisher">
          <Select placeholder="No publisher" options={publishers} {...form.field('publisherId')} />
        </Field>
        <Field label="Publication year" error={errors.publishYear}>
          <Input
            type="number"
            min={BOOK_LIMITS.yearMin}
            max={BOOK_LIMITS.yearMax}
            placeholder="Enter year"
            {...form.field('publishYear')}
          />
        </Field>
        <Field label="Page count" error={errors.pageCount}>
          <Input
            type="number"
            min={1}
            max={BOOK_LIMITS.pageCount}
            placeholder="Enter page count"
            {...form.field('pageCount')}
          />
        </Field>
        <Field label="Language">
          <Select options={languageOptions(value.language)} {...form.field('language')} />
        </Field>
        <Field label="Sale price" error={errors.salePrice} hint="Leave blank for no discount.">
          <Input
            prefix="₫"
            type="number"
            min={0}
            max={BOOK_LIMITS.price}
            step={1}
            placeholder="0"
            {...form.field('salePrice')}
          />
        </Field>
        <Field label="Description" error={errors.description} className="sm:col-span-2">
          <Textarea placeholder="Write a description" {...form.field('description')} />
        </Field>
      </FormGrid>
      <DialogActions onCancel={onClose} submitLabel="Done" />
    </Form>
  )
}
