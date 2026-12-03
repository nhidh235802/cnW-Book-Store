import { useState } from 'react'
import { paths } from '@/admin/app/paths'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, Form, FormError, Input, Select, Textarea } from '@/admin/components/ui/form'
import { ImageUploadButton } from '@/admin/components/ui/image-upload-button'
import { Tabs } from '@/admin/components/ui/tabs'
import { useFormState } from '@/admin/hooks/use-form-state'
import { statusOptions } from '@/admin/lib/status'
import { IMAGE_RULES } from '@/admin/lib/upload'
import { POST_STATUS } from '../constants'
import {
  POST_LIMITS,
  toPostFormValues,
  toPostInput,
  validatePostForm,
  type PostFormErrors,
  type PostFormValues,
} from '../post-form-model'
import type { Post, PostInput } from '../types'
import { HtmlPreview } from './html-preview'

const MODES = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
] as const

interface PostFormProps {
  /** Không truyền = tạo mới; có = chỉnh sửa. */
  post?: Post
  submitLabel: string
  pending: boolean
  error: string | null
  onSubmit: (input: PostInput) => void
}

export function PostForm({ post, submitLabel, pending, error, onSubmit }: PostFormProps) {
  const form = useFormState(toPostFormValues(post))
  const [errors, setErrors] = useState<PostFormErrors>({})
  const [coverImageUrl, setCoverImageUrl] = useState(post?.coverImageUrl ?? null)
  const [isFeatured, setIsFeatured] = useState(post?.isFeatured ?? false)
  const [uploading, setUploading] = useState(false)
  const [mode, setMode] = useState<(typeof MODES)[number]['value']>('write')

  function handleSubmit() {
    const nextErrors = validatePostForm(form.values)
    setErrors(nextErrors)
    // Lỗi của nội dung nằm ở tab Write.
    if (nextErrors.content) setMode('write')
    if (Object.keys(nextErrors).length === 0) onSubmit(toPostInput(form.values, coverImageUrl, isFeatured))
  }

  function control(name: keyof PostFormValues) {
    return { ...form.field(name), 'aria-invalid': errors[name] ? true : undefined }
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Article" />
            <CardBody className="space-y-4">
              <Field label="Title" required error={errors.title}>
                <Input maxLength={POST_LIMITS.title} {...control('title')} />
              </Field>
              <Field
                label="Web address (slug)"
                error={errors.slug}
                hint={
                  post
                    ? 'Changing it breaks links already shared to this article.'
                    : 'Leave empty to build it from the title.'
                }
              >
                <Input maxLength={POST_LIMITS.slug} {...control('slug')} />
              </Field>
              <Field label="Summary" hint="Shown on the blog list.">
                <Textarea rows={2} maxLength={POST_LIMITS.excerpt} {...control('excerpt')} />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <div className="border-b border-line px-3">
              <Tabs items={MODES} value={mode} onChange={setMode} />
            </div>
            <CardBody className="pt-4">
              {mode === 'write' ? (
                <Field
                  label="Content (HTML)"
                  required
                  error={errors.content}
                  hint="Use tags such as <p>, <h2>, <a> and <img>. Scripts, styles and embedded frames are removed when you save."
                >
                  <Textarea
                    maxLength={POST_LIMITS.content}
                    className="h-96 font-mono text-[13px]"
                    {...control('content')}
                  />
                </Field>
              ) : (
                <HtmlPreview html={form.values.content} />
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Publishing" />
            <CardBody className="space-y-4">
              <Field label="Status">
                <Select options={statusOptions(POST_STATUS)} {...form.field('status')} />
              </Field>
              <label className="flex items-center gap-2 text-[13px] text-ink-soft">
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600"
                  checked={isFeatured}
                  onChange={(event) => setIsFeatured(event.target.checked)}
                />
                Feature at the top of the blog
              </label>
              <Field label="Topic">
                <Input maxLength={POST_LIMITS.topic} {...control('topic')} />
              </Field>
              <Field label="Tags" error={errors.tags} hint="Separate with commas.">
                <Input {...control('tags')} />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Cover" description={IMAGE_RULES} />
            <CardBody className="space-y-3">
              {coverImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước trong admin
                <img src={coverImageUrl} alt="Cover preview" className="aspect-16/10 w-full rounded-md object-cover" />
              )}
              <ImageUploadButton
                label={coverImageUrl ? 'Replace cover' : 'Upload cover'}
                uploading={uploading}
                onUploadingChange={setUploading}
                onUploaded={setCoverImageUrl}
              />
              {coverImageUrl && (
                <Button variant="subtle" size="sm" onClick={() => setCoverImageUrl(null)}>
                  Remove cover
                </Button>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card className="flex flex-wrap items-center justify-end gap-3 px-6 py-4">
        <div className="mr-auto">
          <FormError message={error} />
        </div>
        <ButtonLink to={paths.blog} variant="secondary">
          Cancel
        </ButtonLink>
        <Button type="submit" disabled={pending || uploading}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
      </Card>
    </Form>
  )
}
