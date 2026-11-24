import { useState } from 'react'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Field, Form, FormError, Input, Select, Textarea } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { formatDate } from '@/lib/format'
import { ACTIVE_STATUS, statusOptions, type ActiveStatus } from '@/lib/status'
import { authorsApi } from '../api'
import type { Author, AuthorInput } from '../types'

interface AuthorEditorProps {
  open: boolean
  /** null = tạo mới */
  author: Author | null
  onClose: () => void
}

/** "Author editor" – một dialog cho cả tạo mới và chỉnh sửa. */
export function AuthorEditor({ open, author, onClose }: AuthorEditorProps) {
  return (
    <Dialog open={open} title="Author editor" size="lg" onClose={onClose}>
      <AuthorEditorForm author={author} onClose={onClose} />
    </Dialog>
  )
}

function AuthorEditorForm({ author, onClose }: Omit<AuthorEditorProps, 'open'>) {
  const form = useFormState({
    name: author?.name ?? '',
    biography: author?.biography ?? '',
    status: author?.status ?? ('active' as ActiveStatus),
  })
  const [nameError, setNameError] = useState<string>()
  const save = useAction((input: AuthorInput) =>
    author ? authorsApi.update(author.id, input) : authorsApi.create(input),
  )

  async function handleSubmit() {
    const name = form.values.name.trim()
    if (!name) {
      setNameError('Name is required.')
      return
    }
    if (await save.run({ ...form.values, name, biography: form.values.biography.trim() })) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Field label="Name" error={nameError}>
          <Input autoFocus aria-invalid={nameError ? true : undefined} {...form.field('name')} />
        </Field>
        <Field label="Status">
          <Select options={statusOptions(ACTIVE_STATUS)} {...form.field('status')} />
        </Field>
      </div>
      <Field label="Biography">
        <Textarea rows={5} {...form.field('biography')} />
      </Field>
      {author && <p className="text-xs text-ink-muted">Updated {formatDate(author.updatedAt)}</p>}
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
