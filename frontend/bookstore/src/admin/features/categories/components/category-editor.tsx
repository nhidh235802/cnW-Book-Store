import { useState } from 'react'
import { Dialog, DialogActions } from '@/admin/components/ui/dialog'
import { Field, Form, FormError, FormGrid, Input, Select } from '@/admin/components/ui/form'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatDate, slugify } from '@/admin/lib/format'
import { categoriesApi } from '../api'
import type { Category, CategoryInput, CategoryLookup } from '../types'

interface CategoryEditorProps {
  open: boolean
  /** null = tạo mới */
  category: Category | null
  /** Toàn bộ danh mục (rút gọn, từ /admin/lookups) để chọn danh mục cha — không phụ thuộc trang đang xem. */
  lookups: readonly CategoryLookup[]
  onClose: () => void
}

/** "Category editor" – một dialog cho cả tạo mới và chỉnh sửa. */
export function CategoryEditor({ open, category, lookups, onClose }: CategoryEditorProps) {
  return (
    <Dialog open={open} title="Category editor" onClose={onClose}>
      <CategoryEditorForm category={category} lookups={lookups} onClose={onClose} />
    </Dialog>
  )
}

function CategoryEditorForm({ category, lookups, onClose }: Omit<CategoryEditorProps, 'open'>) {
  const form = useFormState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    parentId: category?.parentId ?? '',
    sortOrder: String(category?.sortOrder ?? 0),
  })
  const [orderError, setOrderError] = useState<string>()
  // Khi tạo mới, slug tự sinh theo tên cho tới khi người dùng tự sửa slug.
  const [slugTouched, setSlugTouched] = useState(category !== null)
  const [nameError, setNameError] = useState<string>()
  const save = useAction((input: CategoryInput) =>
    category ? categoriesApi.update(category.id, input) : categoriesApi.create(input),
  )

  // Chỉ 2 cấp: danh mục đang có con thì không thể làm con của danh mục khác.
  const hasChildren = category !== null && lookups.some((entry) => entry.parentId === category.id)
  const parentOptions = lookups
    .filter((entry) => entry.parentId === null && entry.id !== category?.id)
    .map((entry) => ({ value: entry.id, label: entry.name }))

  function handleNameChange(name: string) {
    form.setValue('name', name)
    if (!slugTouched) form.setValue('slug', slugify(name))
  }

  async function handleSubmit() {
    const name = form.values.name.trim()
    const sortOrder = Number(form.values.sortOrder)
    const validOrder = form.values.sortOrder.trim() !== '' && Number.isInteger(sortOrder) && sortOrder >= 0 && sortOrder <= 10000
    setNameError(name ? undefined : 'Name is required.')
    setOrderError(validOrder ? undefined : 'Enter a whole number from 0 to 10000.')
    if (!name || !validOrder) return
    const input: CategoryInput = {
      name,
      // Tên toàn ký tự không Latinh cho slug rỗng: bỏ trường để backend tự sinh (hoặc giữ slug cũ).
      slug: slugify(form.values.slug || name) || undefined,
      parentId: form.values.parentId || null,
      sortOrder,
    }
    if (await save.run(input)) onClose()
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Name" error={nameError}>
          <Input
            autoFocus
            maxLength={100}
            value={form.values.name}
            onChange={(event) => handleNameChange(event.target.value)}
            aria-invalid={nameError ? true : undefined}
          />
        </Field>
        <Field label="Slug">
          <Input
            maxLength={120}
            value={form.values.slug}
            onChange={(event) => {
              setSlugTouched(true)
              form.setValue('slug', event.target.value)
            }}
          />
        </Field>
      </FormGrid>
      <Field label="Parent category" hint={hasChildren ? 'This category has subcategories.' : undefined}>
        <Select
          placeholder="None (top level)"
          options={parentOptions}
          disabled={hasChildren}
          {...form.field('parentId')}
        />
      </Field>
      <Field label="Shop order" error={orderError} hint="Smaller numbers come first in the shop.">
        <Input type="number" min={0} max={10000} step={1} {...form.field('sortOrder')} />
      </Field>
      {category && <p className="text-xs text-ink-muted">Updated {formatDate(category.updatedAt)}</p>}
      <FormError message={save.error} />
      <DialogActions onCancel={onClose} pending={save.pending} />
    </Form>
  )
}
