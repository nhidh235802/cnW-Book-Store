import { useState } from 'react'
import { useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Form, FormError, FormGrid, Input } from '@/components/ui/form'
import { useAction } from '@/hooks/use-action'
import { useFormState } from '@/hooks/use-form-state'
import { settingsApi } from '../api'
import type { AdminAccount } from '../types'

/** Cùng quy tắc với backend: tối thiểu 8 ký tự, có chữ và số. */
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/

/** Tab "My account": tên hiển thị và đổi mật khẩu. */
export function AccountSettingsForm({ account }: { account: AdminAccount }) {
  return (
    <div className="space-y-5">
      <ProfileForm account={account} />
      <PasswordForm />
    </div>
  )
}

function ProfileForm({ account }: { account: AdminAccount }) {
  const form = useFormState({ fullName: account.fullName })
  const [nameError, setNameError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const save = useAction(settingsApi.updateName)

  async function handleSubmit() {
    setSaved(false)
    const fullName = form.values.fullName.trim()
    setNameError(fullName ? undefined : 'Full name is required.')
    if (fullName) setSaved(await save.run(fullName))
  }

  return (
    <Card>
      <CardHeader title="Admin account" />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <FormGrid>
            <Field label="Full name" required error={nameError}>
              <Input autoComplete="name" maxLength={100} {...form.field('fullName')} />
            </Field>
            <Field label="Email address" hint="Email cannot be changed.">
              <Input type="email" value={account.email} disabled readOnly />
            </Field>
          </FormGrid>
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

type PasswordErrors = Partial<Record<'currentPassword' | 'newPassword' | 'confirmPassword', string>>

function PasswordForm() {
  const navigate = useNavigate()
  const form = useFormState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    const { currentPassword, newPassword, confirmPassword } = form.values
    const nextErrors: PasswordErrors = {}
    if (!currentPassword) nextErrors.currentPassword = 'Enter your current password.'
    if (!PASSWORD_PATTERN.test(newPassword)) {
      nextErrors.newPassword = 'Use at least 8 characters with letters and numbers.'
    }
    if (newPassword !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    // Không dùng useAction: thành công là hết phiên, không được chạy lại loader mà phải về trang login.
    setPending(true)
    setError(null)
    try {
      await settingsApi.changePassword({ currentPassword, newPassword })
      navigate(paths.login)
    } catch (cause) {
      if (cause instanceof Response) navigate(paths.login)
      else setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Change password" description="You will be signed out of every device." />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-x-5 gap-y-4 md:grid-cols-3">
            <Field label="Current password" error={errors.currentPassword}>
              <Input type="password" autoComplete="current-password" {...form.field('currentPassword')} />
            </Field>
            <Field label="New password" error={errors.newPassword}>
              <Input type="password" autoComplete="new-password" {...form.field('newPassword')} />
            </Field>
            <Field label="Confirm new password" error={errors.confirmPassword}>
              <Input type="password" autoComplete="new-password" {...form.field('confirmPassword')} />
            </Field>
          </div>
          <FormError message={error} />
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="min-w-44">
              {pending ? 'Saving…' : 'Change password'}
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  )
}
