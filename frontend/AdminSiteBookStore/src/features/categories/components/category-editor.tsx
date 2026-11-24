import { useState } from 'react'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Field, Form, FormError, FormGrid, Input, Select, Textarea } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { formatDate, slugify } from '@/lib/format'
import { ACTIVE_STATUS, statusOptions, type ActiveStatus } from '@/lib/status'
import { categoriesApi } from '../api'
import type { Category, CategoryInput } from '../types'

interface CategoryEditorProps {
  open: boolean
  /** null = tạo mới */
  category: Category | null
  onClose: () => void
}

/** "Category editor" – một dialog cho cả tạo mới và chỉnh sửa. */
export function CategoryEditor({ open, category, onClose }: CategoryEditorProps) {
  return (
    <Dialog open={open} title="Category editor" onClose={onClose}>
      <CategoryEditorForm category={category} onClose={onClose} />
    </Dialog>
  )
}

function CategoryEditorForm({ category, onClose }: Omit<CategoryEditorProps, 'open'>) {
  const form = useFormState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    status: category?.status ?? ('active' as ActiveStatus),
  })
  // Khi tạo mới, slug tự sinh theo tên cho tới khi người dùng tự sửa slug.
  const [slugTouched, setSlugTouched] = useState(category !== null)
  const [nameError, setNameError] = useState<string>()
  const save = useAction((input: CategoryInput) =>
    category ? categoriesApi.update(category.id, input) : categoriesApi.create(input),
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
    const input = { ...form.values, name, slug: slugify(form.values.slug || name) }
    if (await save.run(input)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Name" error={nameError}>
          <Input
            autoFocus
            value={form.values.name}
            onChange={(event) => handleNameChange(event.target.value)}
            aria-invalid={nameError ? true : undefined}
          />
        </Field>
        <Field label="Slug">
          <Input
            value={form.values.slug}
            onChange={(event) => {
              setSlugTouched(true)
              form.setValue('slug', event.target.value)
            }}
          />
        </Field>
      </FormGrid>
      <Field label="Description">
        <Textarea {...form.field('description')} />
      </Field>
      <FormGrid>
        <Field label="Status">
          <Select options={statusOptions(ACTIVE_STATUS)} {...form.field('status')} />
        </Field>
      </FormGrid>
      {category && <p className="text-xs text-ink-muted">Updated {formatDate(category.updatedAt)}</p>}
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
