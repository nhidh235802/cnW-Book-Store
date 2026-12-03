import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Input } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatDate, slugify } from '@/admin/lib/format'
import { publishersApi } from '../api'
import type { Publisher, PublisherInput } from '../types'

interface PublisherEditorProps {
  open: boolean
  /** null = tạo mới */
  publisher: Publisher | null
  onClose: () => void
}

/** Một dialog cho cả tạo mới và chỉnh sửa nhà xuất bản. */
export function PublisherEditor({ open, publisher, onClose }: PublisherEditorProps) {
  return (
    <Dialog open={open} title="Publisher editor" onClose={onClose}>
      <PublisherEditorForm publisher={publisher} onClose={onClose} />
    </Dialog>
  )
}

function PublisherEditorForm({ publisher, onClose }: Omit<PublisherEditorProps, 'open'>) {
  const form = useFormState({ name: publisher?.name ?? '', slug: publisher?.slug ?? '' })
  // Khi tạo mới, slug tự sinh theo tên cho tới khi người dùng tự sửa slug.
  const [slugTouched, setSlugTouched] = useState(publisher !== null)
  const [nameError, setNameError] = useState<string>()
  const save = useAction((input: PublisherInput) =>
    publisher ? publishersApi.update(publisher.id, input) : publishersApi.create(input),
  )

  function handleNameChange(name: string) {
    form.setValue('name', name)
    if (!slugTouched) form.setValue('slug', slugify(name))
  }

  async function handleSubmit() {
    const name = form.values.name.trim()
    if (!name) {
      setNameError('Name is required.')
      return
    }
    // Tên toàn ký tự không Latinh cho slug rỗng: bỏ trường để backend tự sinh (hoặc giữ slug cũ).
    if (await save.run({ name, slug: slugify(form.values.slug || name) || undefined })) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Name" error={nameError}>
        <Input
          autoFocus
          maxLength={150}
          value={form.values.name}
          onChange={(event) => handleNameChange(event.target.value)}
          aria-invalid={nameError ? true : undefined}
        />
      </Field>
      <Field label="Slug">
        <Input
          maxLength={160}
          value={form.values.slug}
          onChange={(event) => {
            setSlugTouched(true)
            form.setValue('slug', event.target.value)
          }}
        />
      </Field>
      {publisher && <p className="text-xs text-ink-muted">Updated {formatDate(publisher.updatedAt)}</p>}
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
