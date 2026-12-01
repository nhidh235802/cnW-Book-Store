import { useState } from 'react'
import { paths } from '@/admin/app/paths'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, Form, FormError, FormGrid, Input, Select } from '@/admin/components/ui/form'
import { useFormState } from '@/admin/hooks/use-form-state'
import { statusOptions } from '@/admin/lib/status'
import type { BookFormOptions } from '../api'
import {
  DEFAULT_BOOK_DETAILS,
  toBookFormValues,
  toBookInput,
  validateBookForm,
  type BookFormErrors,
} from '../book-form-model'
import { PUBLICATION_STATUS } from '../constants'
import type { Book, BookDetails, BookInput } from '../types'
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
  const [details, setDetails] = useState<BookDetails>(book?.details ?? DEFAULT_BOOK_DETAILS)
  const [uploading, setUploading] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const isEdit = book !== undefined

  function handleSubmit() {
    const nextErrors = validateBookForm(form.values, details)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length === 0) {
      onSubmit(toBookInput(form.values, details, coverUrl, book))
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
                  <Input placeholder="Enter book title" maxLength={255} {...control('title')} />
                </Field>
                <FormGrid>
                  <Field
                    label="Category"
                    required
                    error={errors.categoryId}
                    hint={othersHint(book?.categoryIds, 'category')}
                  >
                    <Select placeholder="Select category" options={options.categories} {...control('categoryId')} />
                  </Field>
                  <Field label="Author" required error={errors.authorId} hint={othersHint(book?.authorIds, 'author')}>
                    <Select placeholder="Select author" options={options.authors} {...control('authorId')} />
                  </Field>
                </FormGrid>
                <FormGrid>
                  <Field label="Price" required error={errors.price}>
                    <Input prefix="₫" type="number" min={0} step={1} placeholder="0" {...control('price')} />
                  </Field>
                  <Field
                    label="Stock"
                    required
                    error={errors.stock}
                    hint={isEdit ? 'Change stock in Inventory.' : undefined}
                  >
                    <Input type="number" min={0} step={1} disabled={isEdit} {...control('stock')} />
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
              <CoverPicker
                value={coverUrl}
                title={form.values.title}
                onChange={setCoverUrl}
                uploading={uploading}
                onUploadingChange={setUploading}
              />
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
          <Button type="submit" disabled={pending || uploading}>
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </Card>
      </Form>

      {/* Đặt ngoài <Form> để không bị lồng form */}
      <BookDetailsDialog
        open={detailsOpen}
        value={details}
        publishers={options.publishers}
        onClose={() => setDetailsOpen(false)}
        onDone={setDetails}
      />
    </>
  )
}

/** Sách có nhiều tác giả/danh mục: form chỉ sửa mục đầu, báo rõ các mục còn lại được giữ. */
function othersHint(ids: readonly string[] | undefined, noun: string): string | undefined {
  const others = (ids?.length ?? 0) - 1
  return others > 0 ? `${others} additional ${noun} link(s) will be kept.` : undefined
}
