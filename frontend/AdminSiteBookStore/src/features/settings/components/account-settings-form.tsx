import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Form, FormError, FormGrid, Input } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { MIN_PASSWORD_LENGTH, settingsApi } from '../api'
import type { AdminAccount } from '../types'

type Errors = Partial<Record<'fullName' | 'email' | 'newPassword' | 'confirmPassword', string>>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Tab "My account": thông tin quản trị viên + đổi mật khẩu (tùy chọn). */
export function AccountSettingsForm({ account }: { account: AdminAccount }) {
  const form = useFormState({
    fullName: account.fullName,
    email: account.email,
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [saved, setSaved] = useState(false)
  const save = useAction(settingsApi.updateAccount)

  function validate(): Errors {
    const { fullName, email, newPassword, confirmPassword } = form.values
    const next: Errors = {}
    if (!fullName.trim()) next.fullName = 'Full name is required.'
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address.'
    if (newPassword && newPassword.length < MIN_PASSWORD_LENGTH) {
      next.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
    }
    if (newPassword !== confirmPassword) next.confirmPassword = 'Passwords do not match.'
    return next
  }

  async function handleSubmit() {
    setSaved(false)
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const { fullName, email, currentPassword, newPassword, confirmPassword } = form.values
    // Để trống mật khẩu mới = giữ nguyên mật khẩu hiện tại.
    const passwordChange = newPassword ? { currentPassword, newPassword, confirmPassword } : null
    if (await save.run({ fullName: fullName.trim(), email: email.trim() }, passwordChange)) {
      form.setValues((values) => ({ ...values, currentPassword: '', newPassword: '', confirmPassword: '' }))
      setSaved(true)
    }
  }

  return (
    <Card>
      <CardHeader title="Admin account" />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <FormGrid>
            <Field label="Full name" required error={errors.fullName}>
              <Input autoComplete="name" {...form.field('fullName')} />
            </Field>
            <Field label="Email address" required error={errors.email}>
              <Input type="email" autoComplete="email" {...form.field('email')} />
            </Field>
          </FormGrid>

          <div className="grid gap-x-5 gap-y-4 md:grid-cols-3">
            <Field label="Current password">
              <Input type="password" autoComplete="current-password" {...form.field('currentPassword')} />
            </Field>
            <Field label="New password" error={errors.newPassword}>
              <Input type="password" autoComplete="new-password" {...form.field('newPassword')} />
            </Field>
            <Field label="Confirm new password" error={errors.confirmPassword}>
              <Input type="password" autoComplete="new-password" {...form.field('confirmPassword')} />
            </Field>
          </div>

          <p className="text-xs text-ink-muted">
            Leave password fields blank to keep your current password. New passwords need at least {MIN_PASSWORD_LENGTH}{' '}
            characters.
          </p>
          <FormError message={save.error} />

          <div className="flex items-center justify-end gap-4 pt-2">
            {saved && <span className="text-[13px] text-brand-600">Changes saved.</span>}
            <Button type="submit" disabled={save.pending} className="min-w-44">
              {save.pending ? 'Saving…' : 'Save account changes'}
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  )
}
