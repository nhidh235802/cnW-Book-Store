import { useState } from 'react'
import { paths } from '@/admin/app/paths'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, Form, FormError, FormGrid, Input, Select } from '@/admin/components/ui/form'
import { MultiSelect } from '@/admin/components/ui/multi-select'
import { useFormState } from '@/admin/hooks/use-form-state'
import { statusOptions } from '@/admin/lib/status'
import type { BookFormOptions } from '../api'
import {
  BOOK_LIMITS,
  DEFAULT_BOOK_DETAILS,
  toBookFormValues,
  toBookInput,
  toBookLinks,
  validateBookForm,
  type BookFormErrors,
  type BookLinks,
} from '../book-form-model'
import { PUBLICATION_STATUS } from '../constants'
import type { Book, BookDetails, BookInput } from '../types'
import { BookDetailsDialog } from './book-details-dialog'
import { CoverPicker } from './cover-picker'
import { GalleryPicker } from './gallery-picker'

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
  const [links, setLinks] = useState<BookLinks>(toBookLinks(book))
  const [errors, setErrors] = useState<BookFormErrors>({})
  const [coverUrl, setCoverUrl] = useState(book?.coverUrl ?? null)
  const [details, setDetails] = useState<BookDetails>(book?.details ?? DEFAULT_BOOK_DETAILS)
  const [uploading, setUploading] = useState(false)
  const [imageUrls, setImageUrls] = useState(book?.imageUrls ?? [])
  const [addingImages, setAddingImages] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const isEdit = book !== undefined

  function handleSubmit() {
    const nextErrors = validateBookForm(form.values, details, links, isEdit)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length === 0) {
      onSubmit(toBookInput(form.values, details, links, coverUrl, imageUrls))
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
            {/* overflow-visible: the category and author lists open past the card. */}
            <Card className="overflow-visible">
              <CardHeader title="Book information" />
              <CardBody className="space-y-4">
                <Field label="Title" required error={errors.title}>
                  <Input placeholder="Enter book title" maxLength={BOOK_LIMITS.title} {...control('title')} />
                </Field>
                <FormGrid>
                  <Field
                    group
                    label="Category"
                    required
                    error={errors.categoryIds}
                    hint={linksHint(links.categoryIds.length, 'category')}
                  >
                    <MultiSelect
                      noun="category"
                      options={options.categories}
                      value={links.categoryIds}
                      max={BOOK_LIMITS.links}
                      invalid={Boolean(errors.categoryIds)}
                      onChange={(categoryIds) => setLinks((current) => ({ ...current, categoryIds }))}
                    />
                  </Field>
                  <Field
                    group
                    label="Author"
                    required
                    error={errors.authorIds}
                    hint={linksHint(links.authorIds.length, 'author')}
                  >
                    <MultiSelect
                      noun="author"
                      options={options.authors}
                      value={links.authorIds}
                      max={BOOK_LIMITS.links}
                      invalid={Boolean(errors.authorIds)}
                      onChange={(authorIds) => setLinks((current) => ({ ...current, authorIds }))}
                    />
                  </Field>
                </FormGrid>
                <FormGrid>
                  <Field label="Price" required error={errors.price}>
                    <Input
                      prefix="₫"
                      type="number"
                      min={0}
                      max={BOOK_LIMITS.price}
                      step={1}
                      placeholder="0"
                      {...control('price')}
                    />
                  </Field>
                  <Field
                    label="Stock"
                    required
                    error={errors.stock}
                    hint={isEdit ? 'Change stock in Inventory.' : undefined}
                  >
                    <Input
                      type="number"
                      min={0}
                      max={BOOK_LIMITS.initialStock}
                      step={1}
                      disabled={isEdit}
                      {...control('stock')}
                    />
                  </Field>
                </FormGrid>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Gallery" />
              <CardBody>
                <GalleryPicker
                  value={imageUrls}
                  onChange={setImageUrls}
                  uploading={addingImages}
                  onUploadingChange={setAddingImages}
                />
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
          <Button type="submit" disabled={pending || uploading || addingImages}>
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

/** Gợi ý dưới ô chọn nhiều mục: nhắc mục đầu là mục chính khi có từ hai mục trở lên. */
function linksHint(count: number, noun: 'author' | 'category'): string {
  const plural = noun === 'category' ? 'categories' : 'authors'
  return count > 1
    ? `The first ${noun} is the primary one. Click a name to make it primary.`
    : `Up to ${BOOK_LIMITS.links} ${plural}.`
}
