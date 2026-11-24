import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Field, Form, FormGrid, Input, Select, Textarea } from '@/components/ui/form'
import { useFormState } from '@/hooks/use-form-state'
import { fromDetailsFormValues, toDetailsFormValues, type BookExtras } from '../book-form-model'
import { BOOK_FORMAT_OPTIONS, LANGUAGE_OPTIONS } from '../constants'

interface BookDetailsDialogProps {
  open: boolean
  value: BookExtras
  onClose: () => void
  /** Bấm "Done" → trả dữ liệu mới về form cha (chưa lưu lên server). */
  onDone: (value: BookExtras) => void
}

/** Dialog "Book details" – dùng chung cho cả Add book và Edit book. */
export function BookDetailsDialog({ open, value, onClose, onDone }: BookDetailsDialogProps) {
  return (
    <Dialog open={open} title="Book details" size="lg" onClose={onClose}>
      <BookDetailsForm value={value} onClose={onClose} onDone={onDone} />
    </Dialog>
  )
}

function BookDetailsForm({ value, onClose, onDone }: Omit<BookDetailsDialogProps, 'open'>) {
  const form = useFormState(toDetailsFormValues(value))

  function handleDone() {
    onDone(fromDetailsFormValues(form.values))
    onClose()
  }

  return (
    <Form onSubmit={handleDone}>
      <FormGrid>
        <Field label="ISBN">
          <Input placeholder="Enter ISBN" {...form.field('isbn')} />
        </Field>
        <Field label="Publisher">
          <Input placeholder="Enter publisher" {...form.field('publisher')} />
        </Field>
        <Field label="Publication date">
          <Input type="date" {...form.field('publishedAt')} />
        </Field>
        <Field label="Page count">
          <Input type="number" min={1} placeholder="Enter page count" {...form.field('pageCount')} />
        </Field>
        <Field label="Language">
          <Select options={LANGUAGE_OPTIONS} {...form.field('language')} />
        </Field>
        <Field label="Format">
          <Select options={BOOK_FORMAT_OPTIONS} {...form.field('format')} />
        </Field>
        <Field label="Sale price">
          <Input prefix="$" type="number" min={0} step="0.01" placeholder="0.00" {...form.field('salePrice')} />
        </Field>
        <Field label="Low-stock threshold">
          <Input type="number" min={0} {...form.field('lowStockThreshold')} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea placeholder="Write a description" {...form.field('description')} />
        </Field>
      </FormGrid>
      <DialogActions onCancel={onClose} submitLabel="Done" />
    </Form>
  )
}
