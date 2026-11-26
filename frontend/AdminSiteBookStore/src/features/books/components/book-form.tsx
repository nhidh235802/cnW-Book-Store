import { useState } from 'react'
import { paths } from '@/app/paths'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Form, FormError, FormGrid, Input, Select } from '@/components/ui/form'
import { useFormState } from '@/hooks/use-form-state'
import { statusOptions } from '@/lib/status'
import type { BookFormOptions } from '../api'
import {
  DEFAULT_BOOK_EXTRAS,
  toBookFormValues,
  toBookInput,
  validateBookForm,
  type BookExtras,
  type BookFormErrors,
} from '../book-form-model'
import { PUBLICATION_STATUS } from '../constants'
import type { Book, BookInput } from '../types'
import { BookDetailsDialog } from './book-details-dialog'
import { CoverPicker } from './cover-picker'

interface BookFormProps {
  /** Không truyền = tạo mới; có = chỉnh sửa. */
  book?: Book
  options: BookFormOptions
  submitLabel: string
  pending: boolean
  error: string | null
  onSubmit: (input: BookInput) => void
}

/**
 * Form sách dùng chung cho "Add book" và "Edit book" (đúng như Figma:
 * cùng bố cục, chỉ khác dữ liệu ban đầu và nhãn nút).
 */
export function BookForm({ book, options, submitLabel, pending, error, onSubmit }: BookFormProps) {
  const form = useFormState(toBookFormValues(book))
  const [errors, setErrors] = useState<BookFormErrors>({})
  const [coverUrl, setCoverUrl] = useState(book?.coverUrl ?? null)
  const [extras, setExtras] = useState<BookExtras>(
    book ? { details: book.details, lowStockThreshold: book.lowStockThreshold } : DEFAULT_BOOK_EXTRAS,
  )
  const [detailsOpen, setDetailsOpen] = useState(false)
  const isEdit = book !== undefined

  function handleSubmit() {
    const nextErrors = validateBookForm(form.values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length === 0) {
      onSubmit(toBookInput(form.values, extras, coverUrl))
    }
  }

  /** Thuộc tính chung cho một ô nhập: value/onChange + đánh dấu lỗi. */
  function control(name: keyof typeof form.values) {
    return { ...form.field(name), 'aria-invalid': errors[name] ? true : undefined }
  }

  return (
    <>
      <Form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <Card>
              <CardHeader title="Book information" />
              <CardBody className="space-y-4">
                <Field label="Title" required error={errors.title}>
                  <Input placeholder="Enter book title" {...control('title')} />
                </Field>
                <FormGrid>
                  <Field label="SKU" required error={errors.sku} hint={isEdit ? 'SKU cannot be changed.' : undefined}>
                    <Input placeholder="Enter SKU" disabled={isEdit} {...control('sku')} />
                  </Field>
                  <Field label="Category" required error={errors.categoryId}>
                    <Select placeholder="Select category" options={options.categories} {...control('categoryId')} />
                  </Field>
                </FormGrid>
                <Field label="Author" required error={errors.authorId}>
                  <Select placeholder="Select author" options={options.authors} {...control('authorId')} />
                </Field>
                <FormGrid>
                  <Field label="Price" required error={errors.price}>
                    <Input prefix="$" type="number" min={0} step="0.01" placeholder="0.00" {...control('price')} />
                  </Field>
                  <Field label="Stock" required error={errors.stock}>
                    <Input type="number" min={0} step={1} {...control('stock')} />
                  </Field>
                </FormGrid>
              </CardBody>
            </Card>

            <Button variant="secondary" className="w-full" onClick={() => setDetailsOpen(true)}>
              Additional book details
            </Button>
          </div>

          <Card className="self-start">
            <CardHeader title="Cover" />
            <CardBody className="space-y-6">
              <CoverPicker value={coverUrl} title={form.values.title} onChange={setCoverUrl} />
              <Field label="Publication status">
                <Select options={statusOptions(PUBLICATION_STATUS)} {...form.field('status')} />
              </Field>
            </CardBody>
          </Card>
        </div>

        <Card className="flex flex-wrap items-center justify-end gap-3 px-6 py-4">
          <div className="mr-auto">
            <FormError message={error} />
          </div>
          <ButtonLink to={paths.books} variant="secondary">
            Cancel
          </ButtonLink>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </Card>
      </Form>

      {/* Đặt ngoài <Form> để không bị lồng form */}
      <BookDetailsDialog open={detailsOpen} value={extras} onClose={() => setDetailsOpen(false)} onDone={setExtras} />
    </>
  )
}
