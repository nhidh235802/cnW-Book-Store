import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, Input, Textarea } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatDate } from '@/admin/lib/format'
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
    if (await save.run({ name, biography: form.values.biography.trim(), avatarUrl: author?.avatarUrl ?? null }))
      onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Name" error={nameError}>
        <Input autoFocus maxLength={150} aria-invalid={nameError ? true : undefined} {...form.field('name')} />
      </Field>
      <Field label="Biography">
        <Textarea rows={5} {...form.field('biography')} />
      </Field>
      {author && <p className="text-xs text-ink-muted">Updated {formatDate(author.updatedAt)}</p>}
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
